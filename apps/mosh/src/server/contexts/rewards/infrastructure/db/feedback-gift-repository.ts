import { eq } from 'drizzle-orm';
import type { Transaction } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { executorFor, toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import { rewardsErrors } from '../../application/errors';
import type { FeedbackGiftRecord, FeedbackGiftRepository } from '../../application/ports';
import { feedbackGifts } from './schema';
export function createFeedbackGiftRepository(db: Database): FeedbackGiftRepository {
  return {
    async get(userId: UserId, tx?: Transaction) {
      const [row] = await executorFor(db, tx).select().from(feedbackGifts).where(eq(feedbackGifts.userId, userId));
      return row ? toRecord(row) : null;
    },
    async insert(tx: Transaction, record: FeedbackGiftRecord) {
      try {
        await toDbTransaction(tx).insert(feedbackGifts).values({
          userId: record.userId,
          rating: record.rating,
          message: record.message,
          improvement: record.improvement,
          credits: record.credits,
          planTier: record.planTier,
          source: record.source,
          successfulRunsAtClaim: record.successfulRunsAtClaim,
          ledgerEntryId: record.ledgerEntryId,
          claimedAt: record.claimedAt,
        });
      } catch (error) {
        if (isUniqueViolation(error, 'feedback_gifts_pkey')) throw rewardsErrors.feedbackAlreadyClaimed();
        throw error;
      }
    },
    async delete(tx: Transaction, userId: UserId) {
      const [row] = await toDbTransaction(tx)
        .delete(feedbackGifts)
        .where(eq(feedbackGifts.userId, userId))
        .returning();
      return row ? toRecord(row) : null;
    },
  };
}
type FeedbackGiftRow = typeof feedbackGifts.$inferSelect;
function toRecord(row: FeedbackGiftRow): FeedbackGiftRecord {
  return {
    userId: row.userId as UserId,
    rating: row.rating,
    message: row.message,
    improvement: row.improvement,
    credits: row.credits,
    planTier: row.planTier,
    source: row.source,
    successfulRunsAtClaim: row.successfulRunsAtClaim,
    ledgerEntryId: row.ledgerEntryId as LedgerEntryId | null,
    claimedAt: row.claimedAt,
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
