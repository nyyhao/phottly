import { eq, sum } from 'drizzle-orm';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import { rewardsErrors } from '../../application/errors';
import type {
  StreakClaimRecord,
  StreakClaimRepository,
  StreakRecord,
  StreakRepository,
} from '../../application/ports';
import { streakClaims, streaks } from './schema';
export function createStreakRepository(db: Database): StreakRepository {
  return {
    async lockForUpdate(tx: Transaction, userId: UserId) {
      const executor = toDbTransaction(tx);
      await executor.insert(streaks).values({ userId }).onConflictDoNothing();
      const [row] = await executor.select().from(streaks).where(eq(streaks.userId, userId)).for('update');
      return toRecord(row!);
    },
    async save(tx: Transaction, record: StreakRecord) {
      await toDbTransaction(tx)
        .update(streaks)
        .set({
          currentStreak: record.currentStreak,
          longestStreak: record.longestStreak,
          lastClaimedOn: record.lastClaimedOn,
        })
        .where(eq(streaks.userId, record.userId));
    },
    async get(userId: UserId) {
      const [row] = await db.select().from(streaks).where(eq(streaks.userId, userId));
      return row ? toRecord(row) : null;
    },
  };
}
type StreakRow = typeof streaks.$inferSelect;
function toRecord(row: StreakRow): StreakRecord {
  return {
    userId: row.userId as UserId,
    currentStreak: row.currentStreak,
    longestStreak: row.longestStreak,
    lastClaimedOn: row.lastClaimedOn,
    updatedAt: row.updatedAt,
  };
}
export function createStreakClaimRepository(db: Database): StreakClaimRepository {
  return {
    async sumCredits(userId: UserId) {
      const [row] = await db
        .select({ total: sum(streakClaims.credits) })
        .from(streakClaims)
        .where(eq(streakClaims.userId, userId));
      return Number(row?.total ?? 0);
    },
    async insert(tx: Transaction, claim: StreakClaimRecord) {
      try {
        await toDbTransaction(tx).insert(streakClaims).values({
          id: claim.id,
          userId: claim.userId,
          claimedOn: claim.claimedOn,
          streakDay: claim.streakDay,
          credits: claim.credits,
          ledgerEntryId: claim.ledgerEntryId,
          claimedAt: claim.claimedAt,
        });
      } catch (error) {
        if (isUniqueViolation(error, 'streak_claims_user_claimed_on_key'))
          throw rewardsErrors.alreadyClaimedToday();
        throw error;
      }
    },
  };
}
function isUniqueViolation(error: unknown, constraint: string): boolean {
  const cause = error instanceof Error && error.cause !== undefined ? error.cause : error;
  return (
    typeof cause === 'object' &&
    cause !== null &&
    'code' in cause &&
    cause.code === '23505' &&
    'constraint' in cause &&
    cause.constraint === constraint
  );
}
