import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { UserId, WorkflowId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { validateGraph } from '../domain/graph';
import { WorkflowRun } from '../domain/workflow-run';
import { makeCancelWorkflowRun } from './cancel-workflow-run';
import { fakeGenerationPort, inMemoryWorkflowRuns } from './testing/fakes';
const ownerId = '11111111-1111-4111-8111-111111111111' as UserId;
const owner: Actor = { kind: 'user', userId: ownerId, isAdmin: false };
const strangerId = '99999999-9999-4999-8999-999999999999' as UserId;
const stranger: Actor = { kind: 'user', userId: strangerId, isAdmin: false };
const twoRootGraph = validateGraph({
  nodes: [
    {
      id: 'gen1',
      kind: 'generation',
      mode: 'create_image',
      outputKind: 'image',
      outputs: 1,
      input: { prompt: 'a' },
      sockets: [],
    },
    {
      id: 'gen2',
      kind: 'generation',
      mode: 'create_image',
      outputKind: 'image',
      outputs: 1,
      input: { prompt: 'b' },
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
      graph: twoRootGraph,
      quotedCredits: 20,
    },
    new Date('2026-09-16T12:00:00Z'),
  );
  run.claimReadyNodes();
  const started = await generation.start(owner, {
    mode: 'create_image',
    subjectPersonaId: null,
    outputs: 1,
    input: {},
    clientRequestId: 'wf:node:gen1',
    workflowRunId: run.id,
    workflowNodeId: 'gen1',
  });
  run.attachGenerationRun('gen1', started.runId);
  await workflowRuns.insert({} as Transaction, run);
  const cancelWorkflowRun = makeCancelWorkflowRun({
    uow: immediateUnitOfWork(),
    workflowRuns,
    generation,
    clock: fixedClock('2026-09-16T12:10:00Z'),
  });
  return { cancelWorkflowRun, workflowRuns, generation, id: run.id, generationRunId: started.runId };
}
describe('cancelWorkflowRun', () => {
  it('cancels every unfinished node and cancels the generation run a node had open', async () => {
    const { cancelWorkflowRun, workflowRuns, generation, id, generationRunId } = await setup();
    const state = await cancelWorkflowRun(owner, id);
    expect(state.status).toBe('cancelled');
    expect(state.nodeRuns.map((n) => n.status)).toEqual(['cancelled', 'cancelled']);
    expect(generation.cancelled).toEqual([generationRunId]);
    const stored = await workflowRuns.getForUpdate({} as Transaction, id);
    expect(stored?.status).toBe('cancelled');
  });
  it('is idempotent: cancelling an already-cancelled run cancels nothing twice', async () => {
    const { cancelWorkflowRun, generation, id } = await setup();
    await cancelWorkflowRun(owner, id);
    await cancelWorkflowRun(owner, id);
    expect(generation.cancelled).toHaveLength(1);
  });
  it('is not found for a run the actor does not own', async () => {
    const { cancelWorkflowRun, id } = await setup();
    await expect(cancelWorkflowRun(stranger, id)).rejects.toMatchObject({ code: 'workflows.run_not_found' });
  });
});
