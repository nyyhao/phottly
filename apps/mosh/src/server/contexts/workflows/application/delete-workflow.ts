import type { Actor, UnitOfWork } from '@/server/kernel/application/ports';
import type { WorkflowId } from '@/server/kernel/domain/brand';
import { workflowsErrors } from './errors';
import type { WorkflowRepository } from './ports';
export type DeleteWorkflowDeps = {
  readonly uow: UnitOfWork;
  readonly workflows: WorkflowRepository;
};
export const makeDeleteWorkflow =
  (deps: DeleteWorkflowDeps) =>
  async (actor: Actor, id: WorkflowId): Promise<void> => {
    if (actor.kind !== 'user') throw workflowsErrors.actorNotUser();
    await deps.uow.run(async (tx) => {
      const workflow = await deps.workflows.get(actor.userId, id, tx);
      if (!workflow) throw workflowsErrors.workflowNotFound();
      await deps.workflows.delete(tx, id);
    });
  };
