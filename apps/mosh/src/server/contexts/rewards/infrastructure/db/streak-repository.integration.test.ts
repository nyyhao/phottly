import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import type { StreakRecord } from '../../application/ports';
import { createStreakClaimRepository, createStreakRepository } from './streak-repository';
const { db, close } = connectTestDatabase();
const streaks = createStreakRepository(db);
const streakClaims = createStreakClaimRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@streak.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('StreakRepository', () => {
  it('is null before anything is claimed', async () => {
    await expect(streaks.get(owner)).resolves.toBeNull();
  });
  it('lockForUpdate creates the row at zero the first time an account is touched', async () => {
    const record = await uow.run((tx) => streaks.lockForUpdate(tx, owner));
    expect(record).toMatchObject({ userId: owner, currentStreak: 0, longestStreak: 0, lastClaimedOn: null });
    await expect(streaks.get(owner)).resolves.toMatchObject({ currentStreak: 0 });
  });
  it('save updates the streak state', async () => {
    const updated: StreakRecord = {
      userId: owner,
      currentStreak: 3,
      longestStreak: 5,
      lastClaimedOn: '2026-09-16',
      updatedAt: new Date(),
    };
    await uow.run((tx) => streaks.save(tx, updated));
    await expect(streaks.get(owner)).resolves.toMatchObject({
      currentStreak: 3,
      longestStreak: 5,
      lastClaimedOn: '2026-09-16',
    });
  });
  it('two concurrent claim attempts for the same account: exactly one wins, the streak advances once', async () => {
    const user = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${user}, ${`${user}@streak.example`}, '{"provider":"google"}')`,
    );
    try {
      const claimOnce = () =>
        uow.run(async (tx) => {
          const record = await streaks.lockForUpdate(tx, user);
          if (record.lastClaimedOn === '2026-09-16') throw new Error('already claimed');
          await streakClaims.insert(tx, {
            id: randomUUID(),
            userId: user,
            claimedOn: '2026-09-16',
            streakDay: 1,
            credits: 25,
            ledgerEntryId: randomUUID() as LedgerEntryId,
            claimedAt: new Date(),
          });
          await streaks.save(tx, {
            userId: user,
            currentStreak: 1,
            longestStreak: 1,
            lastClaimedOn: '2026-09-16',
            updatedAt: new Date(),
          });
        });
      const results = await Promise.allSettled([claimOnce(), claimOnce()]);
      const fulfilled = results.filter((result) => result.status === 'fulfilled');
      expect(fulfilled).toHaveLength(1);
      const final = await streaks.get(user);
      expect(final).toMatchObject({ currentStreak: 1, lastClaimedOn: '2026-09-16' });
    } finally {
      await db.execute(sql`delete from auth.users where id = ${user}`);
    }
  });
});
describe('StreakClaimRepository', () => {
  it('inserts a claim', async () => {
    const claim = {
      id: randomUUID(),
      userId: owner,
      claimedOn: '2026-09-17',
      streakDay: 4,
      credits: 75,
      ledgerEntryId: randomUUID() as LedgerEntryId,
      claimedAt: new Date(),
    };
    await uow.run((tx) => streakClaims.insert(tx, claim));
  });
  it('refuses a second claim for the same account on the same day', async () => {
    const claim = {
      id: randomUUID(),
      userId: owner,
      claimedOn: '2026-09-17',
      streakDay: 5,
      credits: 100,
      ledgerEntryId: randomUUID() as LedgerEntryId,
      claimedAt: new Date(),
    };
    await expect(uow.run((tx) => streakClaims.insert(tx, claim))).rejects.toMatchObject({
      kind: 'conflict',
      code: 'rewards.already_claimed_today',
    });
  });
});
