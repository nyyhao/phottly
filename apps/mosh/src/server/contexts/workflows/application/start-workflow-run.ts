import type { Actor, Clock, IdGenerator, JobQueue, UnitOfWork } from '@/server/kernel/application/ports';
import { enqueueTask } from '@/server/kernel/application/tasks';
import type { WorkflowId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { WorkflowRun } from '../domain/workflow-run';
import type { WorkflowRunStatus } from '../domain/vocabulary';
import { workflowsErrors } from './errors';
import { quoteNodes } from './quote-nodes';
import type { GenerationPort, WorkflowRepository, WorkflowRunRepository } from './ports';
import { WORKFLOW_TASKS } from './tasks';
export type StartWorkflowRunResult = {
  readonly workflowRunId: WorkflowRunId;
  readonly status: WorkflowRunStatus;
  readonly quotedCredits: number;
};
export type StartWorkflowRunDeps = {
  readonly uow: UnitOfWork;
  readonly workflows: WorkflowRepository;
  readonly workflowRuns: WorkflowRunRepository;
  readonly generation: GenerationPort;
  readonly queue: JobQueue;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeStartWorkflowRun =
  (deps: StartWorkflowRunDeps) =>
  async (actor: Actor, workflowId: WorkflowId): Promise<StartWorkflowRunResult> => {
    if (actor.kind !== 'user') throw workflowsErrors.actorNotUser();
    const ownerId = actor.userId;
    const workflow = await deps.workflows.get(ownerId, workflowId);
    if (!workflow) throw workflowsErrors.workflowNotFound();
    const { totalCredits } = await quoteNodes(deps.generation, actor, workflow.graph);
    return deps.uow.run(async (tx) => {
      const run = WorkflowRun.create(
        {
          id: deps.ids.newId() as WorkflowRunId,
          workflowId,
          ownerId,
          graph: workflow.graph,
          quotedCredits: totalCredits,
        },
        deps.clock.now(),
      );
      await deps.workflowRuns.insert(tx, run);
      await enqueueTask(deps.queue, tx, WORKFLOW_TASKS.advanceRun, { workflowRunId: run.id });
      return { workflowRunId: run.id, status: run.status, quotedCredits: totalCredits };
    });
  };
