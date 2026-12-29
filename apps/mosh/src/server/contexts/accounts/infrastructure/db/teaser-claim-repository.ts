import { and, eq } from 'drizzle-orm';
import type { Transaction } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { executorFor, toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import { accountsErrors } from '../../application/errors';
import type { TeaserClaimRecord, TeaserClaimRepository } from '../../application/ports';
import { teaserClaims } from './schema';
export function createTeaserClaimRepository(db: Database): TeaserClaimRepository {
  return {
    async get(userId: UserId, tx?: Transaction) {
      const [row] = await executorFor(db, tx).select().from(teaserClaims).where(eq(teaserClaims.userId, userId));
      return row ? toRecord(row) : null;
    },
    async claim(tx: Transaction, userId: UserId, runId: RunId, claimedAt: Date) {
      try {
        await toDbTransaction(tx).insert(teaserClaims).values({ userId, runId, claimedAt });
      } catch (error) {
        if (isUniqueViolation(error, 'teaser_claims_pkey')) throw accountsErrors.teaserUsed();
        throw error;
      }
    },
    async release(tx: Transaction, userId: UserId, runId: RunId) {
      await toDbTransaction(tx)
        .delete(teaserClaims)
        .where(and(eq(teaserClaims.userId, userId), eq(teaserClaims.runId, runId)));
    },
  };
}
type TeaserClaimRow = typeof teaserClaims.$inferSelect;
function toRecord(row: TeaserClaimRow): TeaserClaimRecord {
  return { userId: row.userId as UserId, claimedAt: row.claimedAt, runId: row.runId as RunId | null };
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
