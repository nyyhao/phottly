import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId, WorkflowId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { validateGraph } from '../domain/graph';
import { WorkflowRun } from '../domain/workflow-run';
import { makeGetWorkflowRun } from './get-workflow-run';
import { inMemoryWorkflowRuns } from './testing/fakes';
const ownerId = '11111111-1111-4111-8111-111111111111' as UserId;
const strangerId = '99999999-9999-4999-8999-999999999999' as UserId;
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
  await workflowRuns.insert({} as Transaction, run);
  return { getWorkflowRun: makeGetWorkflowRun({ workflowRunQueries: workflowRuns }), id: run.id };
}
describe('getWorkflowRun', () => {
  it('returns the owner’s run', async () => {
    const { getWorkflowRun, id } = await setup();
    const state = await getWorkflowRun({ kind: 'user', userId: ownerId, isAdmin: false }, id);
    expect(state.id).toBe(id);
  });
  it('is not found for a run the actor does not own', async () => {
    const { getWorkflowRun, id } = await setup();
    await expect(getWorkflowRun({ kind: 'user', userId: strangerId, isAdmin: false }, id)).rejects.toMatchObject({
      code: 'workflows.run_not_found',
    });
  });
});
