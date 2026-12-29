import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import type { FeedbackGiftRecord } from '../../application/ports';
import { createFeedbackGiftRepository } from './feedback-gift-repository';
const { db, close } = connectTestDatabase();
const repository = createFeedbackGiftRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@feedback.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
function record(overrides: Partial<FeedbackGiftRecord> = {}): FeedbackGiftRecord {
  return {
    userId: owner,
    rating: 5,
    message: 'A genuinely long piece of feedback about the product experience.',
    improvement: null,
    credits: 500,
    planTier: 'atelier',
    source: 'web',
    successfulRunsAtClaim: 5,
    ledgerEntryId: randomUUID() as LedgerEntryId,
    claimedAt: new Date('2026-09-16T12:00:00Z'),
    ...overrides,
  };
}
describe('FeedbackGiftRepository', () => {
  it('is null before anything is claimed', async () => {
    await expect(repository.get(owner)).resolves.toBeNull();
  });
  const claimed = record();
  it('inserts and reads back a claim', async () => {
    await uow.run((tx) => repository.insert(tx, claimed));
    await expect(repository.get(owner)).resolves.toEqual(claimed);
  });
  it('refuses a second claim for the same account', async () => {
    await expect(uow.run((tx) => repository.insert(tx, record({ rating: 4 })))).rejects.toMatchObject({
      kind: 'conflict',
      code: 'rewards.feedback_already_claimed',
    });
  });
  it('deletes the claim and returns what it held', async () => {
    const deleted = await uow.run((tx) => repository.delete(tx, owner));
    expect(deleted).toEqual(claimed);
    await expect(repository.get(owner)).resolves.toBeNull();
  });
  it('deleting an account with no claim returns null', async () => {
    await expect(uow.run((tx) => repository.delete(tx, owner))).resolves.toBeNull();
  });
  it('two concurrent claims for the same account: exactly one wins', async () => {
    const user = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${user}, ${`${user}@feedback.example`}, '{"provider":"google"}')`,
    );
    try {
      const results = await Promise.allSettled([
        uow.run((tx) => repository.insert(tx, record({ userId: user }))),
        uow.run((tx) => repository.insert(tx, record({ userId: user, rating: 3 }))),
      ]);
      const fulfilled = results.filter((result) => result.status === 'fulfilled');
      const refused = results.filter(
        (result) =>
          result.status === 'rejected' &&
          (
            result.reason as {
              code?: string;
            }
          ).code === 'rewards.feedback_already_claimed',
      );
      expect(fulfilled).toHaveLength(1);
      expect(refused).toHaveLength(1);
    } finally {
      await db.execute(sql`delete from auth.users where id = ${user}`);
    }
  });
});
