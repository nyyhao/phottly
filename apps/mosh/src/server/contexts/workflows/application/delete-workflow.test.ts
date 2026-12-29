import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { UserId, WorkflowId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { createWorkflow } from '../domain/workflow';
import { makeDeleteWorkflow } from './delete-workflow';
import { inMemoryWorkflows } from './testing/fakes';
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
  const deleteWorkflow = makeDeleteWorkflow({ uow: immediateUnitOfWork(), workflows });
  return { deleteWorkflow, workflows, id: seeded.id };
}
describe('deleteWorkflow', () => {
  it('removes the owner’s workflow', async () => {
    const { deleteWorkflow, workflows, id } = await setup();
    await deleteWorkflow(owner, id);
    expect(await workflows.get(ownerId, id)).toBeNull();
  });
  it('is not found for a workflow the actor does not own, and leaves it in place', async () => {
    const { deleteWorkflow, workflows, id } = await setup();
    await expect(deleteWorkflow(stranger, id)).rejects.toMatchObject({ code: 'workflows.workflow_not_found' });
    expect(await workflows.get(ownerId, id)).not.toBeNull();
  });
});
