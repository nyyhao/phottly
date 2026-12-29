import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { UserId, WorkflowId } from '@/server/kernel/domain/brand';
import { createWorkflow } from '../domain/workflow';
import { makeListWorkflows } from './list-workflows';
import { inMemoryWorkflows } from './testing/fakes';
const ownerId = '11111111-1111-4111-8111-111111111111' as UserId;
const owner: Actor = { kind: 'user', userId: ownerId, isAdmin: false };
const strangerId = '99999999-9999-4999-8999-999999999999' as UserId;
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
function workflow(id: string, ownerId: UserId, updatedAt: Date) {
  const created = createWorkflow({ id: id as WorkflowId, ownerId, name: id, graph: oneNodeGraph, now: updatedAt });
  return created;
}
async function setup() {
  const workflows = inMemoryWorkflows();
  const tx = {} as Transaction;
  await workflows.insert(
    tx,
    workflow('11111111-0000-4000-8000-000000000001', ownerId, new Date('2026-09-16T12:00:00Z')),
  );
  await workflows.insert(
    tx,
    workflow('11111111-0000-4000-8000-000000000002', ownerId, new Date('2026-09-16T12:01:00Z')),
  );
  await workflows.insert(
    tx,
    workflow('11111111-0000-4000-8000-000000000003', strangerId, new Date('2026-09-16T12:02:00Z')),
  );
  return { listWorkflows: makeListWorkflows({ workflowQueries: workflows }) };
}
describe('listWorkflows', () => {
  it('lists only the owner’s workflows, most recently updated first', async () => {
    const { listWorkflows } = await setup();
    const page = await listWorkflows(owner, { limit: 10 });
    expect(page.items.map((w) => w.id)).toEqual([
      '11111111-0000-4000-8000-000000000002',
      '11111111-0000-4000-8000-000000000001',
    ]);
  });
  it('pages with a cursor', async () => {
    const { listWorkflows } = await setup();
    const first = await listWorkflows(owner, { limit: 1 });
    expect(first.items).toHaveLength(1);
    expect(first.nextCursor).not.toBeNull();
    const second = await listWorkflows(owner, { limit: 1, cursor: first.nextCursor! });
    expect(second.items.map((w) => w.id)).toEqual(['11111111-0000-4000-8000-000000000001']);
    expect(second.nextCursor).toBeNull();
  });
});
