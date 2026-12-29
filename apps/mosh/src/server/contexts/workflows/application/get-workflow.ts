import type { Actor } from '@/server/kernel/application/ports';
import type { WorkflowId } from '@/server/kernel/domain/brand';
import type { Workflow } from '../domain/workflow';
import { workflowsErrors } from './errors';
import type { WorkflowRepository } from './ports';
export type GetWorkflowDeps = {
  readonly workflows: WorkflowRepository;
};
export const makeGetWorkflow =
  (deps: GetWorkflowDeps) =>
  async (actor: Actor, id: WorkflowId): Promise<Workflow> => {
    if (actor.kind !== 'user') throw workflowsErrors.actorNotUser();
    const workflow = await deps.workflows.get(actor.userId, id);
    if (!workflow) throw workflowsErrors.workflowNotFound();
    return workflow;
  };
