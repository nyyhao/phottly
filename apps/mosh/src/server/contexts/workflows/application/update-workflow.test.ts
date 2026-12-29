import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { UserId, WorkflowId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { createWorkflow } from '../domain/workflow';
import { makeUpdateWorkflow } from './update-workflow';
import { fakeMediaPort, inMemoryWorkflows } from './testing/fakes';
const ownerId = '11111111-1111-4111-8111-111111111111' as UserId;
const owner: Actor = { kind: 'user', userId: ownerId, isAdmin: false };
const strangerId = '99999999-9999-4999-8999-999999999999' as UserId;
const stranger: Actor = { kind: 'user', userId: strangerId, isAdmin: false };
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
  const seeded = createWorkflow({
    id: '22222222-2222-4222-8222-222222222222' as WorkflowId,
    ownerId,
    name: 'Original',
    graph: oneNodeGraph,
    now: new Date('2026-09-16T12:00:00Z'),
  });
  await workflows.insert({} as Transaction, seeded);
  const updateWorkflow = makeUpdateWorkflow({
    uow: immediateUnitOfWork(),
    workflows,
    media: fakeMediaPort(),
    clock: fixedClock('2026-09-16T12:05:00Z'),
  });
  return { updateWorkflow, workflows, id: seeded.id };
}
describe('updateWorkflow', () => {
  it('renames and/or replaces the graph, bumping updatedAt', async () => {
    const { updateWorkflow, id } = await setup();
    const updated = await updateWorkflow({ actor: owner, id, name: 'Renamed' });
    expect(updated.name).toBe('Renamed');
    expect(updated.updatedAt).toEqual(new Date('2026-09-16T12:05:00Z'));
  });
  it('is not found for a workflow the actor does not own', async () => {
    const { updateWorkflow, id } = await setup();
    await expect(updateWorkflow({ actor: stranger, id, name: 'Stolen' })).rejects.toMatchObject({
      code: 'workflows.workflow_not_found',
    });
  });
  it('rejects a replacement graph that does not validate', async () => {
    const { updateWorkflow, id } = await setup();
    await expect(updateWorkflow({ actor: owner, id, graph: { nodes: 'nope', edges: [] } })).rejects.toMatchObject({
      code: 'workflows.invalid_graph',
    });
  });
});
