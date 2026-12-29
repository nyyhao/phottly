import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { uuidV7Generator } from '@/server/kernel/infrastructure/system';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { makeApplyMovement } from '../../application/apply-movement';
import { makeSpend } from '../../application/spend';
import type { Movement } from '../../domain/movement';
import { createLedgerRepository } from './ledger-repository';
const { db, close } = connectTestDatabase();
const repository = createLedgerRepository(db);
const uow = createUnitOfWork(db);
const clock = { now: () => new Date() };
const owner = randomUUID() as UserId;
const stranger = randomUUID() as UserId;
beforeAll(async () => {
  for (const id of [owner, stranger]) {
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${id}, ${`${id}@ledger.example`}, '{"provider":"google"}')`,
    );
  }
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id in (${owner}, ${stranger})`);
  await close();
});
function movement(overrides: Partial<Movement> = {}): Movement {
  return {
    userId: owner,
    delta: -100,
    reason: 'generation_charge',
    reference: { type: 'run', id: randomUUID() },
    idempotencyKey: randomUUID(),
    note: null,
    actorUserId: null,
    ...overrides,
  };
}
describe('LedgerRepository', () => {
  it('locks the balance row, creating it at 0 the first time an account is touched', async () => {
    const balance = await uow.run((tx) => repository.lockBalance(tx, owner));
    expect(balance).toBe(0);
  });
  it('writes the entry with balance_after and updates the balance', async () => {
    const { apply } = makeApplyMovement({ ledger: repository, clock, ids: uuidV7Generator });
    await uow.run((tx) =>
      apply(tx, movement({ delta: 500, reason: 'purchase', reference: { type: 'purchase', id: randomUUID() } })),
    );
    const entry = await uow.run((tx) => apply(tx, movement({ delta: -200 })));
    expect(entry.balanceAfter).toBe(300);
    expect(await uow.run((tx) => repository.lockBalance(tx, owner))).toBe(300);
  });
  it('a retried key returns the first entry and moves nothing', async () => {
    const { apply } = makeApplyMovement({ ledger: repository, clock, ids: uuidV7Generator });
    const key = randomUUID();
    const balanceBefore = await uow.run((tx) => repository.lockBalance(tx, owner));
    const first = await uow.run((tx) => apply(tx, movement({ delta: -10, idempotencyKey: key })));
    const retry = await uow.run((tx) => apply(tx, movement({ delta: -10, idempotencyKey: key })));
    expect(retry).toEqual(first);
    const balanceAfter = await uow.run((tx) => repository.lockBalance(tx, owner));
    expect(balanceAfter).toBe(balanceBefore - 10);
  });
  it('conflicts when the same key is reused for a different movement', async () => {
    const { apply } = makeApplyMovement({ ledger: repository, clock, ids: uuidV7Generator });
    const key = randomUUID();
    await uow.run((tx) =>
      apply(
        tx,
        movement({
          delta: 500,
          reason: 'purchase',
          reference: { type: 'purchase', id: randomUUID() },
          idempotencyKey: key,
        }),
      ),
    );
    await expect(
      uow.run((tx) =>
        apply(
          tx,
          movement({
            userId: stranger,
            delta: 500,
            reason: 'purchase',
            reference: { type: 'purchase', id: randomUUID() },
            idempotencyKey: key,
          }),
        ),
      ),
    ).rejects.toMatchObject({ kind: 'conflict', code: 'credits.idempotency_key_conflict' });
  });
  it('clamps a clawback to what is available and records the shortfall', async () => {
    const { apply, applyClawback } = makeApplyMovement({ ledger: repository, clock, ids: uuidV7Generator });
    const user = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${user}, ${`${user}@ledger.example`}, '{"provider":"google"}')`,
    );
    try {
      await uow.run((tx) =>
        apply(
          tx,
          movement({
            userId: user,
            delta: 30,
            reason: 'purchase',
            reference: { type: 'purchase', id: randomUUID() },
          }),
        ),
      );
      const entry = await uow.run((tx) =>
        applyClawback(
          tx,
          movement({
            userId: user,
            delta: -100,
            reason: 'billing_clawback',
            reference: { type: 'refund', id: randomUUID() },
          }),
        ),
      );
      expect(entry).toMatchObject({
        delta: -30,
        balanceAfter: 0,
        note: expect.stringContaining('30 of the requested 100'),
      });
    } finally {
      await db.execute(sql`delete from auth.users where id = ${user}`);
    }
  });
  it('never overdraws under concurrent spends against one balance', async () => {
    const user = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${user}, ${`${user}@ledger.example`}, '{"provider":"google"}')`,
    );
    try {
      const spend = makeSpend({ uow, ledger: repository, clock, ids: uuidV7Generator });
      await uow.run((tx) =>
        makeApplyMovement({ ledger: repository, clock, ids: uuidV7Generator }).apply(
          tx,
          movement({
            userId: user,
            delta: 500,
            reason: 'purchase',
            reference: { type: 'purchase', id: randomUUID() },
          }),
        ),
      );
      const attempts = 20;
      const results = await Promise.allSettled(
        Array.from({ length: attempts }, () =>
          spend({
            userId: user,
            amount: 100,
            reason: 'generation_charge',
            reference: { type: 'run', id: randomUUID() },
            idempotencyKey: randomUUID(),
          }),
        ),
      );
      const succeeded = results.filter((result) => result.status === 'fulfilled');
      const refused = results.filter(
        (result) =>
          result.status === 'rejected' &&
          (
            result.reason as {
              code?: string;
            }
          ).code === 'credits.insufficient',
      );
      expect(succeeded.length + refused.length).toBe(attempts);
      expect(succeeded).toHaveLength(5);
      const finalBalance = await uow.run((tx) => repository.lockBalance(tx, user));
      expect(finalBalance).toBe(0);
      expect(finalBalance).toBeGreaterThanOrEqual(0);
    } finally {
      await db.execute(sql`delete from auth.users where id = ${user}`);
    }
  });
  it('is a database row lock, not application-level: an insert-or-return race for the same key across two accounts still resolves to one winner', async () => {
    const key = randomUUID();
    const a = randomUUID() as UserId;
    const b = randomUUID() as UserId;
    for (const id of [a, b]) {
      await db.execute(
        sql`insert into auth.users (id, email, raw_app_meta_data) values (${id}, ${`${id}@ledger.example`}, '{"provider":"google"}')`,
      );
    }
    try {
      const { apply } = makeApplyMovement({ ledger: repository, clock, ids: uuidV7Generator });
      for (const user of [a, b]) {
        await uow.run((tx) =>
          apply(
            tx,
            movement({
              userId: user,
              delta: 500,
              reason: 'purchase',
              reference: { type: 'purchase', id: randomUUID() },
            }),
          ),
        );
      }
      const results = await Promise.allSettled([
        uow.run((tx) => apply(tx, movement({ userId: a, delta: -10, idempotencyKey: key }))),
        uow.run((tx) => apply(tx, movement({ userId: b, delta: -10, idempotencyKey: key }))),
      ]);
      const fulfilled = results.filter((result) => result.status === 'fulfilled');
      const conflicted = results.filter(
        (result) =>
          result.status === 'rejected' &&
          (
            result.reason as {
              code?: string;
            }
          ).code === 'credits.idempotency_key_conflict',
      );
      expect(fulfilled).toHaveLength(1);
      expect(conflicted).toHaveLength(1);
    } finally {
      await db.execute(sql`delete from auth.users where id in (${a}, ${b})`);
    }
  });
});
