import type { Actor } from '@/server/kernel/application/ports';
import type { WorkflowRunId } from '@/server/kernel/domain/brand';
import type { WorkflowRunState } from '../domain/workflow-run';
import { workflowsErrors } from './errors';
import type { WorkflowRunQueries } from './ports';
export type GetWorkflowRunDeps = {
  readonly workflowRunQueries: WorkflowRunQueries;
};
export const makeGetWorkflowRun =
  (deps: GetWorkflowRunDeps) =>
  async (actor: Actor, id: WorkflowRunId): Promise<WorkflowRunState> => {
    if (actor.kind !== 'user') throw workflowsErrors.actorNotUser();
    const state = await deps.workflowRunQueries.getRun(actor.userId, id);
    if (!state) throw workflowsErrors.workflowRunNotFound();
    return state;
  };
