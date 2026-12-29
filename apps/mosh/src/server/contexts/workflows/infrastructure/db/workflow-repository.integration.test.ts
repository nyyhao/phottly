import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserId, WorkflowId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createWorkflow, updateWorkflow } from '../../domain/workflow';
import { createWorkflowQueries } from './workflow-queries';
import { createWorkflowRepository } from './workflow-repository';
const { db, close } = connectTestDatabase();
const repository = createWorkflowRepository(db);
const queries = createWorkflowQueries(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
const stranger = randomUUID() as UserId;
const t0 = new Date('2026-09-16T12:00:00.000Z');
const t1 = new Date('2026-09-16T12:05:00.000Z');
const chainGraph = {
  nodes: [
    { id: 'prompt', kind: 'prompt', text: 'a red bicycle' },
    {
      id: 'gen1',
      kind: 'generation',
      mode: 'create_image',
      outputKind: 'image',
      outputs: 1,
      input: {},
      sockets: [{ field: 'prompt', kind: 'text', required: true, multiple: false }],
    },
  ],
  edges: [{ id: 'e1', source: 'prompt', target: 'gen1', targetField: 'prompt' }],
};
beforeAll(async () => {
  for (const id of [owner, stranger]) {
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${id}, ${`${id}@workflows.example`}, '{"provider":"google"}')`,
    );
  }
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id in (${owner}, ${stranger})`);
  await close();
});
describe('workflow repository', () => {
  it('round trips a graph exactly, including its edges and sockets', async () => {
    const workflow = createWorkflow({
      id: randomUUID() as WorkflowId,
      ownerId: owner,
      name: 'Chain',
      graph: chainGraph,
      now: t0,
    });
    await uow.run((tx) => repository.insert(tx, workflow));
    const loaded = await repository.get(owner, workflow.id);
    expect(loaded).toEqual(workflow);
  });
  it('is owner-scoped: another owner sees nothing', async () => {
    const workflow = createWorkflow({
      id: randomUUID() as WorkflowId,
      ownerId: owner,
      name: 'Mine',
      graph: chainGraph,
      now: t0,
    });
    await uow.run((tx) => repository.insert(tx, workflow));
    expect(await repository.get(stranger, workflow.id)).toBeNull();
  });
  it('saves a rename and a replaced graph', async () => {
    const workflow = createWorkflow({
      id: randomUUID() as WorkflowId,
      ownerId: owner,
      name: 'Original',
      graph: chainGraph,
      now: t0,
    });
    await uow.run((tx) => repository.insert(tx, workflow));
    const renamed = updateWorkflow(workflow, { name: 'Renamed', graph: { nodes: [], edges: [] } }, t1);
    await uow.run((tx) => repository.save(tx, renamed));
    const loaded = await repository.get(owner, workflow.id);
    expect(loaded).toMatchObject({ name: 'Renamed', graph: { nodes: [], edges: [] } });
  });
  it('leaves `updated_at` to the database trigger rather than the value `save` was given', async () => {
    const workflow = createWorkflow({
      id: randomUUID() as WorkflowId,
      ownerId: owner,
      name: 'Original',
      graph: chainGraph,
      now: t0,
    });
    await uow.run((tx) => repository.insert(tx, workflow));
    const stale = updateWorkflow(workflow, { name: 'Touched' }, new Date('2000-01-01T00:00:00Z'));
    await uow.run((tx) => repository.save(tx, stale));
    const loaded = await repository.get(owner, workflow.id);
    expect(loaded!.updatedAt.getTime()).toBeGreaterThan(workflow.createdAt.getTime());
  });
  it('deletes a workflow', async () => {
    const workflow = createWorkflow({
      id: randomUUID() as WorkflowId,
      ownerId: owner,
      name: 'Gone soon',
      graph: chainGraph,
      now: t0,
    });
    await uow.run((tx) => repository.insert(tx, workflow));
    await uow.run((tx) => repository.delete(tx, workflow.id));
    expect(await repository.get(owner, workflow.id)).toBeNull();
  });
});
describe('workflow queries', () => {
  it('lists the owner’s workflows, most recently updated first, and pages with a cursor', async () => {
    const listOwner = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${listOwner}, ${`${listOwner}@workflows.example`}, '{"provider":"google"}')`,
    );
    try {
      const first = createWorkflow({
        id: randomUUID() as WorkflowId,
        ownerId: listOwner,
        name: 'First',
        graph: chainGraph,
        now: t0,
      });
      const second = createWorkflow({
        id: randomUUID() as WorkflowId,
        ownerId: listOwner,
        name: 'Second',
        graph: chainGraph,
        now: t1,
      });
      await uow.run((tx) => repository.insert(tx, first));
      await uow.run((tx) => repository.insert(tx, second));
      const page = await queries.list(listOwner, { limit: 1 });
      expect(page.items).toHaveLength(1);
      expect(page.items[0]!.id).toBe(second.id);
      expect(page.nextCursor).not.toBeNull();
      const next = await queries.list(listOwner, { limit: 1, cursor: page.nextCursor! });
      expect(next.items.map((w) => w.id)).toEqual([first.id]);
      expect(next.nextCursor).toBeNull();
    } finally {
      await db.execute(sql`delete from auth.users where id = ${listOwner}`);
    }
  });
});
