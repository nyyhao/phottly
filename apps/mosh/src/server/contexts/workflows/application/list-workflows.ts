import type { Page } from '@/server/kernel/application/cursor';
import type { Actor } from '@/server/kernel/application/ports';
import type { Workflow } from '../domain/workflow';
import { workflowsErrors } from './errors';
import type { WorkflowListFilter, WorkflowQueries } from './ports';
export type ListWorkflowsDeps = {
  readonly workflowQueries: WorkflowQueries;
};
export const makeListWorkflows =
  (deps: ListWorkflowsDeps) =>
  async (actor: Actor, filter: WorkflowListFilter): Promise<Page<Workflow>> => {
    if (actor.kind !== 'user') throw workflowsErrors.actorNotUser();
    return deps.workflowQueries.list(actor.userId, filter);
  };
