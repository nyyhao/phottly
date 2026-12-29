import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, RunId, UserId, WorkflowId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork, recordingJobQueue } from '@/server/kernel/testing/fakes';
import { validateGraph } from '../domain/graph';
import { WorkflowRun } from '../domain/workflow-run';
import { makeOnGenerationRunFinished } from './on-generation-run-finished';
import { fakeGenerationPort, inMemoryWorkflowRuns } from './testing/fakes';
const ownerId = '11111111-1111-4111-8111-111111111111' as UserId;
const owner: Actor = { kind: 'user', userId: ownerId, isAdmin: false };
const asset = '44444444-4444-4444-8444-444444444444' as AssetId;
const oneNodeGraph = validateGraph({
  nodes: [
    {
      id: 'g',
      kind: 'generation',
      mode: 'create_image',
      outputKind: 'image',
      outputs: 1,
      input: { prompt: 'a' },
      sockets: [],
    },
  ],
  edges: [],
});
async function setup() {
  const workflowRuns = inMemoryWorkflowRuns();
  const generation = fakeGenerationPort();
  const run = WorkflowRun.create(
    {
      id: '22222222-2222-4222-8222-222222222222' as WorkflowRunId,
      workflowId: '33333333-3333-4333-8333-333333333333' as WorkflowId,
      ownerId,
      graph: oneNodeGraph,
      quotedCredits: 10,
    },
    new Date('2026-09-16T12:00:00Z'),
  );
  run.claimReadyNodes();
  const started = await generation.start(owner, {
    mode: 'create_image',
    subjectPersonaId: null,
    outputs: 1,
    input: {},
    clientRequestId: 'wf:node:g',
    workflowRunId: run.id,
    workflowNodeId: 'g',
  });
  run.attachGenerationRun('g', started.runId);
  await workflowRuns.insert({} as Transaction, run);
  const queue = recordingJobQueue();
  const onGenerationRunFinished = makeOnGenerationRunFinished({
    uow: immediateUnitOfWork(),
    workflowRuns,
    generation,
    queue,
  });
  return {
    onGenerationRunFinished,
    workflowRuns,
    generation,
    queue,
    workflowRunId: run.id,
    generationRunId: started.runId,
  };
}
describe('onGenerationRunFinished', () => {
  it('is a no-op for a run that does not belong to any workflow node', async () => {
    const { onGenerationRunFinished, queue } = await setup();
    await onGenerationRunFinished('99999999-9999-4999-8999-999999999999' as RunId);
    expect(queue.jobs).toEqual([]);
  });
  it('records a delivered node and re-enqueues the advance task', async () => {
    const { onGenerationRunFinished, workflowRuns, generation, queue, workflowRunId, generationRunId } =
      await setup();
    generation.finish(generationRunId, 'completed', [asset]);
    await onGenerationRunFinished(generationRunId);
    const run = (await workflowRuns.getForUpdate({} as Transaction, workflowRunId))!;
    expect(run.nodeRun('g')).toMatchObject({ status: 'completed', outputAssetIds: [asset] });
    expect(queue.jobs).toMatchObject([{ task: 'workflows.advance-run', payload: { workflowRunId } }]);
  });
  it('records a failed node', async () => {
    const { onGenerationRunFinished, workflowRuns, generation, workflowRunId, generationRunId } = await setup();
    generation.finish(generationRunId, 'failed');
    await onGenerationRunFinished(generationRunId);
    const run = (await workflowRuns.getForUpdate({} as Transaction, workflowRunId))!;
    expect(run.nodeRun('g').status).toBe('failed');
  });
  it('is idempotent: a second call for the same run changes nothing and enqueues nothing more', async () => {
    const { onGenerationRunFinished, workflowRuns, generation, queue, workflowRunId, generationRunId } =
      await setup();
    generation.finish(generationRunId, 'completed', [asset]);
    await onGenerationRunFinished(generationRunId);
    await onGenerationRunFinished(generationRunId);
    const run = (await workflowRuns.getForUpdate({} as Transaction, workflowRunId))!;
    expect(run.nodeRun('g').status).toBe('completed');
    expect(queue.jobs).toHaveLength(1);
  });
});
