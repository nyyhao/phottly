import type { Actor, Clock, UnitOfWork } from '@/server/kernel/application/ports';
import type { WorkflowRunId } from '@/server/kernel/domain/brand';
import type { WorkflowRunState } from '../domain/workflow-run';
import { workflowsErrors } from './errors';
import type { GenerationPort, WorkflowRunRepository } from './ports';
export type CancelWorkflowRunDeps = {
  readonly uow: UnitOfWork;
  readonly workflowRuns: WorkflowRunRepository;
  readonly generation: GenerationPort;
  readonly clock: Clock;
};
export const makeCancelWorkflowRun =
  (deps: CancelWorkflowRunDeps) =>
  async (actor: Actor, id: WorkflowRunId): Promise<WorkflowRunState> => {
    if (actor.kind !== 'user') throw workflowsErrors.actorNotUser();
    const { state, toCancel } = await deps.uow.run(async (tx) => {
      const run = await deps.workflowRuns.getForUpdate(tx, id);
      if (!run || run.ownerId !== actor.userId) throw workflowsErrors.workflowRunNotFound();
      if (run.isFinished) return { state: run.toState(), toCancel: [] };
      const toCancel = run.cancel(deps.clock.now());
      await deps.workflowRuns.save(tx, run);
      return { state: run.toState(), toCancel };
    });
    for (const nodeRun of toCancel) {
      if (nodeRun.generationRunId !== null) await deps.generation.cancel(actor, nodeRun.generationRunId);
    }
    return state;
  };
