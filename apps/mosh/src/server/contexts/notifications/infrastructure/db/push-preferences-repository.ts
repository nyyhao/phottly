import { eq } from 'drizzle-orm';
import type { UserId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { PushPreferencesRepository } from '../../application/ports';
import { pushPreferences } from './schema';
export function createPushPreferencesRepository(db: Database): PushPreferencesRepository {
  return {
    async get(userId: UserId) {
      const [row] = await db.select().from(pushPreferences).where(eq(pushPreferences.userId, userId));
      return row ? { userId: row.userId as UserId, runFinished: row.runFinished, updatedAt: row.updatedAt } : null;
    },
    async upsert(tx, userId, patch) {
      const executor = toDbTransaction(tx);
      await executor
        .insert(pushPreferences)
        .values({ userId, runFinished: patch.runFinished })
        .onConflictDoUpdate({ target: pushPreferences.userId, set: { runFinished: patch.runFinished } });
    },
  };
}
