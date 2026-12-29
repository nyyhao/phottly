import { eq } from 'drizzle-orm';
import type { UserId } from '@/server/kernel/domain/brand';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import type {
  DeletionRequestCompletion,
  DeletionRequestRecord,
  DeletionRequestRepository,
} from '../../application/ports';
import { deletionRequests } from './schema';
export function createDeletionRequestRepository(db: Database): DeletionRequestRepository {
  return {
    async insert(record: DeletionRequestRecord) {
      await db.insert(deletionRequests).values({
        id: record.id,
        subjectUserId: record.subjectUserId,
        emailHmac: record.emailHmac,
        requestedAt: record.requestedAt,
        completedAt: record.completedAt,
        outcome: record.outcome,
        retainedCategories: [...record.retainedCategories],
        evidenceId: record.evidenceId,
        notes: record.notes,
      });
    },
    async complete(id: string, patch: DeletionRequestCompletion) {
      await db
        .update(deletionRequests)
        .set({
          outcome: patch.outcome,
          retainedCategories: [...patch.retainedCategories],
          evidenceId: patch.evidenceId,
          completedAt: patch.completedAt,
          notes: patch.notes,
        })
        .where(eq(deletionRequests.id, id));
    },
  };
}
export async function findDeletionRequest(db: Database, id: string): Promise<DeletionRequestRecord | null> {
  const [row] = await db.select().from(deletionRequests).where(eq(deletionRequests.id, id));
  if (!row) return null;
  return {
    id: row.id,
    subjectUserId: row.subjectUserId as UserId,
    emailHmac: row.emailHmac,
    requestedAt: row.requestedAt,
    completedAt: row.completedAt,
    outcome: row.outcome,
    retainedCategories: row.retainedCategories,
    evidenceId: row.evidenceId,
    notes: row.notes,
  };
}
