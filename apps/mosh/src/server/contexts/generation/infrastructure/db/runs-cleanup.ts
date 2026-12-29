import { and, eq } from 'drizzle-orm';
import type { Transaction } from '@/server/kernel/application/ports';
import type { PersonaId, UserId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import { runs } from './schema';
export function createRunsCleanup(
  _db: Database,
): (tx: Transaction, ownerId: UserId, personaId: PersonaId) => Promise<void> {
  return async (tx, ownerId, personaId) => {
    const executor = toDbTransaction(tx);
    await executor
      .delete(runs)
      .where(and(eq(runs.userId, ownerId), eq(runs.subjectPersonaId, personaId), eq(runs.surface, 'studio')));
  };
}
