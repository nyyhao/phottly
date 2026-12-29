import { eq } from 'drizzle-orm';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { executorFor, toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { PreferencesRecord, PreferencesRepository } from '../../application/ports';
import type { Preferences } from '../../domain/preferences';
import { preferences as preferencesTable } from './schema';
export function createPreferencesRepository(db: Database): PreferencesRepository {
  return {
    async get(userId: UserId, tx?: Transaction) {
      const [row] = await executorFor(db, tx)
        .select()
        .from(preferencesTable)
        .where(eq(preferencesTable.userId, userId));
      return row ? toRecord(row) : null;
    },
    async upsert(tx: Transaction, userId: UserId, next: Preferences) {
      await toDbTransaction(tx)
        .insert(preferencesTable)
        .values({ userId, ...next })
        .onConflictDoUpdate({ target: preferencesTable.userId, set: { ...next } });
    },
  };
}
type PreferencesRow = typeof preferencesTable.$inferSelect;
function toRecord(row: PreferencesRow): PreferencesRecord {
  return {
    userId: row.userId as UserId,
    emailGenerationComplete: row.emailGenerationComplete,
    productUpdates: row.productUpdates,
    saveUploadedSelfies: row.saveUploadedSelfies,
    defaultAspectRatio: row.defaultAspectRatio,
    haptics: row.haptics,
    reduceMotion: row.reduceMotion,
    hideFailedGenerations: row.hideFailedGenerations,
    studioTourSeenAt: row.studioTourSeenAt,
    updatedAt: row.updatedAt,
  };
}
