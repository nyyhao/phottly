import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createTeaserClaimRepository } from './teaser-claim-repository';
const { db, close } = connectTestDatabase();
const repository = createTeaserClaimRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@teaser.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('TeaserClaimRepository', () => {
  it('is null before anything is claimed', async () => {
    await expect(repository.get(owner)).resolves.toBeNull();
  });
  it('claims the teaser and records the run', async () => {
    const runId = randomUUID() as RunId;
    const claimedAt = new Date('2026-09-16T12:00:00Z');
    await uow.run((tx) => repository.claim(tx, owner, runId, claimedAt));
    await expect(repository.get(owner)).resolves.toEqual({ userId: owner, claimedAt, runId });
  });
  it('refuses a second claim for the same account', async () => {
    const attempt = uow.run((tx) => repository.claim(tx, owner, randomUUID() as RunId, new Date()));
    await expect(attempt).rejects.toMatchObject({ kind: 'conflict', code: 'accounts.teaser_used' });
  });
  it('release only removes the claim when it is still for the given run', async () => {
    const otherRunId = randomUUID() as RunId;
    await uow.run((tx) => repository.release(tx, owner, otherRunId));
    await expect(repository.get(owner)).resolves.not.toBeNull();
    const current = await repository.get(owner);
    await uow.run((tx) => repository.release(tx, owner, current!.runId!));
    await expect(repository.get(owner)).resolves.toBeNull();
  });
  it('two concurrent claims for the same account: exactly one wins', async () => {
    const user = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${user}, ${`${user}@teaser.example`}, '{"provider":"google"}')`,
    );
    try {
      const runA = randomUUID() as RunId;
      const runB = randomUUID() as RunId;
      const results = await Promise.allSettled([
        uow.run((tx) => repository.claim(tx, user, runA, new Date())),
        uow.run((tx) => repository.claim(tx, user, runB, new Date())),
      ]);
      const fulfilled = results.filter((result) => result.status === 'fulfilled');
      const refused = results.filter(
        (result) =>
          result.status === 'rejected' &&
          (
            result.reason as {
              code?: string;
            }
          ).code === 'accounts.teaser_used',
      );
      expect(fulfilled).toHaveLength(1);
      expect(refused).toHaveLength(1);
      const claim = await repository.get(user);
      expect(claim).not.toBeNull();
      expect([runA, runB]).toContain(claim!.runId);
    } finally {
      await db.execute(sql`delete from auth.users where id = ${user}`);
    }
  });
});
