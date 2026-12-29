import type { Actor, JobQueue, UnitOfWork } from '@/server/kernel/application/ports';
import { enqueueTask } from '@/server/kernel/application/tasks';
import type { RunId } from '@/server/kernel/domain/brand';
import type { GenerationPort, WorkflowRunRepository } from './ports';
import { WORKFLOW_TASKS } from './tasks';
export type OnGenerationRunFinishedDeps = {
  readonly uow: UnitOfWork;
  readonly workflowRuns: WorkflowRunRepository;
  readonly generation: GenerationPort;
  readonly queue: JobQueue;
};
export const makeOnGenerationRunFinished =
  (deps: OnGenerationRunFinishedDeps) =>
  async (runId: RunId): Promise<void> => {
    const link = await deps.workflowRuns.findByGenerationRunId(runId);
    if (!link) return;
    const ownerId = await deps.uow.run(async (tx) => {
      const run = await deps.workflowRuns.getForUpdate(tx, link.workflowRunId);
      if (!run || run.isFinished || run.nodeRun(link.nodeId).status !== 'running') return null;
      return run.ownerId;
    });
    if (!ownerId) return;
    const actor: Actor = { kind: 'user', userId: ownerId, isAdmin: false };
    const status = await deps.generation.getRun(actor, runId);
    if (status.status !== 'completed' && status.status !== 'failed' && status.status !== 'cancelled') return;
    await deps.uow.run(async (tx) => {
      const run = await deps.workflowRuns.getForUpdate(tx, link.workflowRunId);
      if (!run || run.isFinished || run.nodeRun(link.nodeId).status !== 'running') return;
      if (status.status === 'completed') run.completeNode(link.nodeId, status.deliveredAssetIds);
      else run.failNode(link.nodeId);
      await deps.workflowRuns.save(tx, run);
      await enqueueTask(deps.queue, tx, WORKFLOW_TASKS.advanceRun, { workflowRunId: link.workflowRunId });
    });
  };
