import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AssetId, RunId, UserId, WorkflowId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { validateGraph } from '../../domain/graph';
import { createWorkflow } from '../../domain/workflow';
import { WorkflowRun, type NewWorkflowRun } from '../../domain/workflow-run';
import { createWorkflowRepository } from './workflow-repository';
import { createWorkflowRunQueries } from './workflow-run-queries';
import { createWorkflowRunRepository } from './workflow-run-repository';
const { db, close } = connectTestDatabase();
const repository = createWorkflowRunRepository(db);
const queries = createWorkflowRunQueries(db);
const workflows = createWorkflowRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
const t0 = new Date('2026-09-16T12:00:00.000Z');
const t1 = new Date('2026-09-16T12:05:00.000Z');
let workflowId: WorkflowId;
const threeNodeGraph = validateGraph({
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
      input: {},
      sockets: [{ field: 'referenceAssetIds', kind: 'image', required: true, multiple: true }],
    },
    {
      id: 'gen3',
      kind: 'generation',
      mode: 'create_image',
      outputKind: 'image',
      outputs: 1,
      input: { prompt: 'c' },
      sockets: [],
    },
  ],
  edges: [{ id: 'e1', source: 'gen1', target: 'gen2', targetField: 'referenceAssetIds' }],
});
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
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@workflow-runs.example`}, '{"provider":"google"}')`,
  );
  const workflow = createWorkflow({
    id: randomUUID() as WorkflowId,
    ownerId: owner,
    name: 'For runs',
    graph: threeNodeGraph,
    now: t0,
  });
  await uow.run((tx) => workflows.insert(tx, workflow));
  workflowId = workflow.id;
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
function newRun(overrides: Partial<NewWorkflowRun> = {}): NewWorkflowRun {
  return {
    id: randomUUID() as WorkflowRunId,
    workflowId,
    ownerId: owner,
    graph: threeNodeGraph,
    quotedCredits: 30,
    ...overrides,
  };
}
describe('workflow run repository', () => {
  it('stores a new run with a waiting node run per generation node, and loads it back identically', async () => {
    const run = WorkflowRun.create(newRun(), t0);
    await uow.run((tx) => repository.insert(tx, run));
    const loaded = await uow.run((tx) => repository.getForUpdate(tx, run.id));
    expect(loaded?.toState()).toEqual(run.toState());
  });
  it('persists a run through claim, attach, complete, fail, skip and finalize', async () => {
    const run = WorkflowRun.create(newRun(), t0);
    await uow.run((tx) => repository.insert(tx, run));
    await uow.run(async (tx) => {
      const stored = (await repository.getForUpdate(tx, run.id))!;
      stored.claimReadyNodes();
      await repository.save(tx, stored);
    });
    const genRunId1 = randomUUID() as RunId;
    const asset = randomUUID() as AssetId;
    await uow.run(async (tx) => {
      const stored = (await repository.getForUpdate(tx, run.id))!;
      stored.attachGenerationRun('gen1', genRunId1);
      stored.failNode('gen1');
      stored.completeNode('gen3', [asset]);
      const skipped = stored.skipDownstreamOfFailures();
      expect(skipped).toEqual(['gen2']);
      expect(stored.readyToFinalize).toBe(true);
      stored.finalize(t1);
      await repository.save(tx, stored);
    });
    const loaded = (await uow.run((tx) => repository.getForUpdate(tx, run.id)))!;
    expect(loaded.status).toBe('completed');
    expect(loaded.toState().finishedAt).toEqual(t1);
    expect(loaded.nodeRuns.map((n) => [n.nodeId, n.status, n.generationRunId, n.outputAssetIds])).toEqual([
      ['gen1', 'failed', genRunId1, []],
      ['gen2', 'skipped', null, []],
      ['gen3', 'completed', null, [asset]],
    ]);
  });
  it('finds the node a generation run belongs to', async () => {
    const run = WorkflowRun.create(newRun(), t0);
    run.claimReadyNodes();
    const genRunId = randomUUID() as RunId;
    run.attachGenerationRun('gen1', genRunId);
    await uow.run((tx) => repository.insert(tx, run));
    expect(await repository.findByGenerationRunId(genRunId)).toEqual({ workflowRunId: run.id, nodeId: 'gen1' });
    expect(await repository.findByGenerationRunId(randomUUID() as RunId)).toBeNull();
  });
  it('getRun is owner-scoped', async () => {
    const run = WorkflowRun.create(newRun(), t0);
    await uow.run((tx) => repository.insert(tx, run));
    expect((await queries.getRun(owner, run.id))?.id).toBe(run.id);
    expect(await queries.getRun(randomUUID() as UserId, run.id)).toBeNull();
  });
  it('makes writers of one run take turns: a concurrent claim cannot start the same node twice', async () => {
    const run = WorkflowRun.create(newRun({ graph: twoRootGraph }), t0);
    await uow.run((tx) => repository.insert(tx, run));
    let releaseFirst!: () => void;
    const firstHoldsLock = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const events: string[] = [];
    const first = uow.run(async (tx) => {
      const stored = (await repository.getForUpdate(tx, run.id))!;
      events.push('first locked');
      await firstHoldsLock;
      const claimed = stored.claimReadyNodes();
      await repository.save(tx, stored);
      events.push(`first claimed ${[...claimed].sort().join(',')}`);
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    const second = uow.run(async (tx) => {
      const stored = (await repository.getForUpdate(tx, run.id))!;
      events.push('second locked');
      const claimed = stored.claimReadyNodes();
      await repository.save(tx, stored);
      events.push(`second claimed ${[...claimed].sort().join(',') || 'nothing'}`);
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    releaseFirst();
    await Promise.all([first, second]);
    expect(events).toEqual(['first locked', 'first claimed gen1,gen2', 'second locked', 'second claimed nothing']);
    const loaded = (await uow.run((tx) => repository.getForUpdate(tx, run.id)))!;
    expect(loaded.nodeRuns.map((n) => n.status)).toEqual(['running', 'running']);
  });
});
