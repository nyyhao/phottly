import { and, eq } from 'drizzle-orm';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import type { WorkflowRunQueries } from '../../application/ports';
import { loadStates } from './workflow-run-repository';
import { workflowRuns } from './schema';
export function createWorkflowRunQueries(db: Database): WorkflowRunQueries {
  return {
    async getRun(ownerId, id) {
      const [row] = await db
        .select()
        .from(workflowRuns)
        .where(and(eq(workflowRuns.id, id), eq(workflowRuns.userId, ownerId)));
      if (!row) return null;
      const [state] = await loadStates(db, [row]);
      return state ?? null;
    },
  };
}
