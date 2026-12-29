import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { UserId, WorkflowId } from '@/server/kernel/domain/brand';
import { createWorkflow } from '../domain/workflow';
import { makeGetWorkflow } from './get-workflow';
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
  return { getWorkflow: makeGetWorkflow({ workflows }), id: seeded.id };
}
describe('getWorkflow', () => {
  it('returns the owner’s workflow', async () => {
    const { getWorkflow, id } = await setup();
    expect((await getWorkflow(owner, id)).id).toBe(id);
  });
  it('is not found for a workflow the actor does not own', async () => {
    const { getWorkflow, id } = await setup();
    await expect(getWorkflow(stranger, id)).rejects.toMatchObject({ code: 'workflows.workflow_not_found' });
  });
  it('rejects a request not made on behalf of a signed-in user', async () => {
    const { getWorkflow, id } = await setup();
    await expect(getWorkflow({ kind: 'system', name: 'cron' }, id)).rejects.toMatchObject({
      code: 'workflows.actor_not_user',
    });
  });
});
