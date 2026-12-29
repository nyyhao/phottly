import { eq } from 'drizzle-orm';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import { creditsErrors } from '../../application/errors';
import type { LedgerEntry, LedgerRepository } from '../../application/ports';
import type { LedgerReferenceType } from '../../domain/vocabulary';
import { balances, ledgerEntries } from './schema';
export function createLedgerRepository(_db: Database): LedgerRepository {
  return {
    async lockBalance(tx, userId) {
      const executor = toDbTransaction(tx);
      await executor.insert(balances).values({ userId, balance: 0 }).onConflictDoNothing();
      const [row] = await executor
        .select({ balance: balances.balance })
        .from(balances)
        .where(eq(balances.userId, userId))
        .for('update');
      return row!.balance;
    },
    async findByIdempotencyKey(tx, idempotencyKey) {
      const executor = toDbTransaction(tx);
      const [row] = await executor
        .select()
        .from(ledgerEntries)
        .where(eq(ledgerEntries.idempotencyKey, idempotencyKey));
      return row ? toEntry(row) : null;
    },
    async record(tx, entry) {
      const executor = toDbTransaction(tx);
      try {
        await executor.insert(ledgerEntries).values(entryRow(entry));
      } catch (error) {
        if (isUniqueViolation(error, 'ledger_entries_idempotency_key_key')) {
          throw creditsErrors.idempotencyKeyConflict(entry.idempotencyKey);
        }
        throw error;
      }
      await executor
        .update(balances)
        .set({ balance: entry.balanceAfter })
        .where(eq(balances.userId, entry.userId));
    },
  };
}
type LedgerEntryRow = typeof ledgerEntries.$inferSelect;
export function toEntry(row: LedgerEntryRow): LedgerEntry {
  return {
    id: row.id as LedgerEntryId,
    userId: row.userId as UserId,
    delta: row.delta,
    balanceAfter: row.balanceAfter,
    reason: row.reason,
    reference: row.referenceType === null ? null : { type: row.referenceType, id: row.referenceId! },
    idempotencyKey: row.idempotencyKey,
    note: row.note,
    actorUserId: row.actorUserId as UserId | null,
    createdAt: row.createdAt,
  };
}
function entryRow(entry: LedgerEntry): typeof ledgerEntries.$inferInsert {
  return {
    id: entry.id,
    userId: entry.userId,
    delta: entry.delta,
    balanceAfter: entry.balanceAfter,
    reason: entry.reason,
    referenceType: entry.reference?.type as LedgerReferenceType | undefined,
    referenceId: entry.reference?.id,
    idempotencyKey: entry.idempotencyKey,
    note: entry.note,
    actorUserId: entry.actorUserId,
    createdAt: entry.createdAt,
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
