import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { uuidV7Generator } from '@/server/kernel/infrastructure/system';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { makeApplyMovement } from '../../application/apply-movement';
import type { Movement } from '../../domain/movement';
import { createLedgerQueries } from './ledger-queries';
import { createLedgerRepository } from './ledger-repository';
const { db, close } = connectTestDatabase();
const repository = createLedgerRepository(db);
const queries = createLedgerQueries(db);
const uow = createUnitOfWork(db);
const clock = { now: () => new Date() };
const { apply } = makeApplyMovement({ ledger: repository, clock, ids: uuidV7Generator });
const owner = randomUUID() as UserId;
const stranger = randomUUID() as UserId;
beforeAll(async () => {
  for (const id of [owner, stranger]) {
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${id}, ${`${id}@ledger-queries.example`}, '{"provider":"google"}')`,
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
    delta: 10,
    reason: 'purchase',
    reference: { type: 'purchase', id: randomUUID() },
    idempotencyKey: randomUUID(),
    note: null,
    actorUserId: null,
    ...overrides,
  };
}
describe('LedgerQueries', () => {
  it('is 0 for an account with no ledger activity yet', async () => {
    expect(await queries.getBalance(randomUUID() as UserId)).toBe(0);
  });
  it('reads the current balance', async () => {
    await uow.run((tx) => apply(tx, movement({ delta: 250 })));
    expect(await queries.getBalance(owner)).toBeGreaterThanOrEqual(250);
  });
  it("lists an account's own entries and never another account's", async () => {
    const mine = randomUUID();
    const theirs = randomUUID();
    await uow.run((tx) => apply(tx, movement({ idempotencyKey: mine })));
    await uow.run((tx) => apply(tx, movement({ userId: stranger, idempotencyKey: theirs })));
    const page = await queries.listLedger({ userId: stranger, limit: 50 });
    expect(page.items.map((entry) => entry.idempotencyKey)).toContain(theirs);
    expect(page.items.map((entry) => entry.idempotencyKey)).not.toContain(mine);
  });
  it('lists across every account when userId is omitted', async () => {
    const mine = randomUUID();
    const theirs = randomUUID();
    await uow.run((tx) => apply(tx, movement({ idempotencyKey: mine })));
    await uow.run((tx) => apply(tx, movement({ userId: stranger, idempotencyKey: theirs })));
    const page = await queries.listLedger({ limit: 500 });
    const keys = page.items.map((entry) => entry.idempotencyKey);
    expect(keys).toContain(mine);
    expect(keys).toContain(theirs);
  });
  it('pages newest first without skipping entries that share a timestamp', async () => {
    const user = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${user}, ${`${user}@ledger-queries.example`}, '{"provider":"google"}')`,
    );
    try {
      const keys = [randomUUID(), randomUUID(), randomUUID()];
      for (const key of keys) {
        await uow.run((tx) => apply(tx, movement({ userId: user, idempotencyKey: key })));
      }
      await db.execute(
        sql`update credits.ledger_entries set created_at = '2026-09-16 12:00:00.123456+00' where user_id = ${user}`,
      );
      const seen: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await queries.listLedger({ userId: user, limit: 1, cursor });
        seen.push(...page.items.map((entry) => entry.idempotencyKey));
        cursor = page.nextCursor ?? undefined;
      } while (cursor);
      expect([...seen].sort()).toEqual([...keys].sort());
    } finally {
      await db.execute(sql`delete from auth.users where id = ${user}`);
    }
  });
  it('carries the reference through', async () => {
    const key = randomUUID();
    const referenceId = randomUUID();
    await uow.run((tx) =>
      apply(tx, movement({ idempotencyKey: key, reference: { type: 'purchase', id: referenceId } })),
    );
    const page = await queries.listLedger({ userId: owner, limit: 500 });
    const entry = page.items.find((candidate) => candidate.idempotencyKey === key);
    expect(entry?.reference).toEqual({ type: 'purchase', id: referenceId });
  });
});
