import type { Actor, Clock, UnitOfWork } from '@/server/kernel/application/ports';
import type { PersonaId, RunId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { isRetryable } from '@/server/kernel/domain/errors';
import { resolveNodeInput, type GenerationNode, type UpstreamValue, type WorkflowGraph } from '../domain/graph';
import type { GenerationPort, WorkflowRunRepository } from './ports';
export type AdvanceWorkflowRunCommand = {
  readonly workflowRunId: WorkflowRunId;
};
export type AdvanceWorkflowRunDeps = {
  readonly uow: UnitOfWork;
  readonly workflowRuns: WorkflowRunRepository;
  readonly generation: GenerationPort;
  readonly clock: Clock;
};
type StartOutcome = {
  readonly nodeId: string;
  readonly generationRunId: RunId | null;
};
export const makeAdvanceWorkflowRun =
  (deps: AdvanceWorkflowRunDeps) =>
  async ({ workflowRunId }: AdvanceWorkflowRunCommand): Promise<void> => {
    const claim = await deps.uow.run(async (tx) => {
      const run = await deps.workflowRuns.getForUpdate(tx, workflowRunId);
      if (!run || run.isFinished) return null;
      run.skipDownstreamOfFailures();
      const claimed = run.claimReadyNodes();
      const unlinked = run.nodeRuns
        .filter((nodeRun) => nodeRun.status === 'running' && nodeRun.generationRunId === null)
        .map((nodeRun) => nodeRun.nodeId);
      await deps.workflowRuns.save(tx, run);
      return {
        nodesToStart: [...new Set([...claimed, ...unlinked])],
        graph: run.graph,
        ownerId: run.ownerId,
        nodeRuns: run.nodeRuns,
      };
    });
    if (!claim) return;
    const actor: Actor = { kind: 'user', userId: claim.ownerId, isAdmin: false };
    const upstream = new Map<string, UpstreamValue>(
      claim.nodeRuns
        .filter((nodeRun) => nodeRun.status === 'completed')
        .map((nodeRun) => [nodeRun.nodeId, { assetIds: nodeRun.outputAssetIds }]),
    );
    const settled = await Promise.allSettled(
      claim.nodesToStart.map((nodeId) =>
        startExternally(deps.generation, actor, workflowRunId, claim.graph, upstream, nodeId),
      ),
    );
    const outcomes = settled.filter(
      (result): result is PromiseFulfilledResult<StartOutcome> => result.status === 'fulfilled',
    );
    const retryableFailure = settled.find(
      (result): result is PromiseRejectedResult => result.status === 'rejected',
    )?.reason;
    for (const { value: outcome } of outcomes) {
      await deps.uow.run(async (tx) => {
        const run = await deps.workflowRuns.getForUpdate(tx, workflowRunId);
        if (!run || run.isFinished) return;
        const nodeRun = run.nodeRun(outcome.nodeId);
        if (nodeRun.status !== 'running') return;
        if (outcome.generationRunId !== null) run.attachGenerationRun(outcome.nodeId, outcome.generationRunId);
        else run.failNode(outcome.nodeId);
        await deps.workflowRuns.save(tx, run);
      });
    }
    await deps.uow.run(async (tx) => {
      const run = await deps.workflowRuns.getForUpdate(tx, workflowRunId);
      if (!run || run.isFinished) return;
      run.skipDownstreamOfFailures();
      if (run.readyToFinalize) run.finalize(deps.clock.now());
      await deps.workflowRuns.save(tx, run);
    });
    if (retryableFailure !== undefined) throw retryableFailure;
  };
async function startExternally(
  generation: GenerationPort,
  actor: Actor,
  workflowRunId: WorkflowRunId,
  graph: WorkflowGraph,
  upstream: ReadonlyMap<string, UpstreamValue>,
  nodeId: string,
): Promise<StartOutcome> {
  const node = graph.nodes.find((entry) => entry.id === nodeId) as GenerationNode;
  const input = resolveNodeInput(graph, nodeId, upstream);
  try {
    const started = await generation.start(actor, {
      mode: node.mode,
      ...(node.model ? { model: node.model } : {}),
      subjectPersonaId: node.subjectPersonaId as PersonaId | null,
      outputs: node.outputs,
      input,
      clientRequestId: `workflow:${workflowRunId}:node:${nodeId}`,
      workflowRunId,
      workflowNodeId: nodeId,
    });
    return { nodeId, generationRunId: started.runId };
  } catch (error) {
    if (isRetryable(error)) throw error;
    return { nodeId, generationRunId: null };
  }
}
