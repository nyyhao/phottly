import { eq } from 'drizzle-orm';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { executorFor, toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { AgeVerificationRecord, AgeVerificationRepository } from '../../application/ports';
import { birthDateAlreadySet } from '../../domain/errors';
import { ageVerifications } from './schema';
export function createAgeVerificationRepository(db: Database): AgeVerificationRepository {
  return {
    async get(userId: UserId, tx?: Transaction) {
      const [row] = await executorFor(db, tx)
        .select()
        .from(ageVerifications)
        .where(eq(ageVerifications.userId, userId));
      return row ? toRecord(row) : null;
    },
    async upsert(tx: Transaction, record: AgeVerificationRecord) {
      const executor = toDbTransaction(tx);
      try {
        await executor
          .insert(ageVerifications)
          .values({
            userId: record.userId,
            birthDate: record.birthDate,
            method: record.method,
            verifiedAt: record.verifiedAt,
          })
          .onConflictDoUpdate({
            target: ageVerifications.userId,
            set: { birthDate: record.birthDate, method: record.method, verifiedAt: record.verifiedAt },
          });
      } catch (error) {
        if (isWriteOnceViolation(error)) throw birthDateAlreadySet();
        throw error;
      }
    },
  };
}
type AgeVerificationRow = typeof ageVerifications.$inferSelect;
function toRecord(row: AgeVerificationRow): AgeVerificationRecord {
  return {
    userId: row.userId as UserId,
    birthDate: row.birthDate,
    method: row.method,
    verifiedAt: row.verifiedAt,
  };
}
function isWriteOnceViolation(error: unknown): boolean {
  const cause = error instanceof Error && error.cause !== undefined ? error.cause : error;
  return (
    typeof cause === 'object' &&
    cause !== null &&
    'code' in cause &&
    cause.code === '23514' &&
    'message' in cause &&
    typeof cause.message === 'string' &&
    cause.message.includes('birth_date is write-once')
  );
}
