import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { UserId, WorkflowId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, recordingJobQueue, sequentialIds } from '@/server/kernel/testing/fakes';
import { createWorkflow } from '../domain/workflow';
import { makeStartWorkflowRun } from './start-workflow-run';
import { fakeGenerationPort, inMemoryWorkflowRuns, inMemoryWorkflows } from './testing/fakes';
const ownerId = '11111111-1111-4111-8111-111111111111' as UserId;
const owner: Actor = { kind: 'user', userId: ownerId, isAdmin: false };
const oneNodeGraph = {
  nodes: [
    {
      id: 'g',
      kind: 'generation',
      mode: 'create_image',
      outputKind: 'image',
      outputs: 1,
      input: { prompt: 'a cat' },
      sockets: [],
    },
  ],
  edges: [],
};
async function setup() {
  const workflows = inMemoryWorkflows();
  const workflowRuns = inMemoryWorkflowRuns();
  const seeded = createWorkflow({
    id: '22222222-2222-4222-8222-222222222222' as WorkflowId,
    ownerId,
    name: 'Original',
    graph: oneNodeGraph,
    now: new Date('2026-09-16T12:00:00Z'),
  });
  await workflows.insert({} as Transaction, seeded);
  const uow = immediateUnitOfWork();
  const queue = recordingJobQueue();
  const startWorkflowRun = makeStartWorkflowRun({
    uow,
    workflows,
    workflowRuns,
    generation: fakeGenerationPort(),
    queue,
    clock: fixedClock('2026-09-16T12:05:00Z'),
    ids: sequentialIds(),
  });
  return { startWorkflowRun, workflowRuns, queue, workflowId: seeded.id };
}
describe('startWorkflowRun', () => {
  it('snapshots the graph, creates a waiting node run per generation node, and enqueues the advance task', async () => {
    const { startWorkflowRun, workflowRuns, queue, workflowId } = await setup();
    const result = await startWorkflowRun(owner, workflowId);
    expect(result.status).toBe('running');
    expect(result.quotedCredits).toBe(10);
    const run = await workflowRuns.getForUpdate({} as Transaction, result.workflowRunId);
    expect(run?.nodeRuns.map((n) => [n.nodeId, n.status])).toEqual([['g', 'waiting']]);
    expect(queue.jobs).toMatchObject([
      { task: 'workflows.advance-run', payload: { workflowRunId: result.workflowRunId } },
    ]);
  });
  it('rejects starting a workflow the actor does not own', async () => {
    const { startWorkflowRun, workflowId } = await setup();
    const strangerId = '99999999-9999-4999-8999-999999999999' as UserId;
    const stranger: Actor = { kind: 'user', userId: strangerId, isAdmin: false };
    await expect(startWorkflowRun(stranger, workflowId)).rejects.toMatchObject({
      code: 'workflows.workflow_not_found',
    });
  });
});
