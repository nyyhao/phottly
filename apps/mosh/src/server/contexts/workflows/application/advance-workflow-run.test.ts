import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { AssetId, UserId, WorkflowId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { validateGraph } from '../domain/graph';
import { WorkflowRun } from '../domain/workflow-run';
import { makeAdvanceWorkflowRun } from './advance-workflow-run';
import { fakeGenerationPort, inMemoryWorkflowRuns } from './testing/fakes';
const ownerId = '11111111-1111-4111-8111-111111111111' as UserId;
function threeNodeGraph() {
  return validateGraph({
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
}
async function setup() {
  const workflowRuns = inMemoryWorkflowRuns();
  const generation = fakeGenerationPort();
  const run = WorkflowRun.create(
    {
      id: '22222222-2222-4222-8222-222222222222' as WorkflowRunId,
      workflowId: '33333333-3333-4333-8333-333333333333' as WorkflowId,
      ownerId,
      graph: threeNodeGraph(),
      quotedCredits: 30,
    },
    new Date('2026-09-16T12:00:00Z'),
  );
  await workflowRuns.insert({} as Transaction, run);
  const advanceWorkflowRun = makeAdvanceWorkflowRun({
    uow: immediateUnitOfWork(),
    workflowRuns,
    generation,
    clock: fixedClock('2026-09-16T12:05:00Z'),
  });
  return { advanceWorkflowRun, workflowRuns, generation, id: run.id };
}
describe('advanceWorkflowRun: a three-node graph with a failure branch', () => {
  it('starts independent roots, skips the branch downstream of a failure, and completes on the surviving branch', async () => {
    const { advanceWorkflowRun, workflowRuns, generation, id } = await setup();
    await advanceWorkflowRun({ workflowRunId: id });
    let run = (await workflowRuns.getForUpdate({} as Transaction, id))!;
    expect(run.nodeRun('gen1').status).toBe('running');
    expect(run.nodeRun('gen3').status).toBe('running');
    expect(run.nodeRun('gen2').status).toBe('waiting');
    expect(generation.runs.size).toBe(2);
    const gen1RunId = run.nodeRun('gen1').generationRunId!;
    const gen3RunId = run.nodeRun('gen3').generationRunId!;
    generation.finish(gen1RunId, 'failed');
    await workflowRuns.save({} as Transaction, run);
    run.failNode('gen1');
    await workflowRuns.save({} as Transaction, run);
    await advanceWorkflowRun({ workflowRunId: id });
    run = (await workflowRuns.getForUpdate({} as Transaction, id))!;
    expect(run.nodeRun('gen2').status).toBe('skipped');
    expect(run.status).toBe('running');
    const asset = '44444444-4444-4444-8444-444444444444' as AssetId;
    generation.finish(gen3RunId, 'completed', [asset]);
    run.completeNode('gen3', [asset]);
    await workflowRuns.save({} as Transaction, run);
    await advanceWorkflowRun({ workflowRunId: id });
    run = (await workflowRuns.getForUpdate({} as Transaction, id))!;
    expect(run.status).toBe('completed');
    expect(run.nodeRuns.map((n) => [n.nodeId, n.status])).toEqual([
      ['gen1', 'failed'],
      ['gen2', 'skipped'],
      ['gen3', 'completed'],
    ]);
  });
  it('resolves gen2’s input from gen1’s delivered output once gen1 completes', async () => {
    const { advanceWorkflowRun, workflowRuns, generation, id } = await setup();
    await advanceWorkflowRun({ workflowRunId: id });
    let run = (await workflowRuns.getForUpdate({} as Transaction, id))!;
    const gen1RunId = run.nodeRun('gen1').generationRunId!;
    const asset = '44444444-4444-4444-8444-444444444444' as AssetId;
    generation.finish(gen1RunId, 'completed', [asset]);
    run.completeNode('gen1', [asset]);
    await workflowRuns.save({} as Transaction, run);
    await advanceWorkflowRun({ workflowRunId: id });
    run = (await workflowRuns.getForUpdate({} as Transaction, id))!;
    expect(run.nodeRun('gen2').status).toBe('running');
    const gen2RunId = run.nodeRun('gen2').generationRunId!;
    expect(generation.runs.get(gen2RunId)?.request.input).toEqual({ referenceAssetIds: [asset] });
  });
  it('does not claim or start an already-running node a second time', async () => {
    const { advanceWorkflowRun, generation, id } = await setup();
    await advanceWorkflowRun({ workflowRunId: id });
    expect(generation.runs.size).toBe(2);
    await advanceWorkflowRun({ workflowRunId: id });
    expect(generation.runs.size).toBe(2);
  });
  it('fails just the node when generation refuses its request, and keeps the other branch going', async () => {
    const workflowRuns = inMemoryWorkflowRuns();
    const generation = fakeGenerationPort({ refuseModes: new Set(['create_image']) });
    const run = WorkflowRun.create(
      {
        id: '55555555-5555-4555-8555-555555555555' as WorkflowRunId,
        workflowId: '33333333-3333-4333-8333-333333333333' as WorkflowId,
        ownerId,
        graph: threeNodeGraph(),
        quotedCredits: 30,
      },
      new Date('2026-09-16T12:00:00Z'),
    );
    await workflowRuns.insert({} as Transaction, run);
    const advanceWorkflowRun = makeAdvanceWorkflowRun({
      uow: immediateUnitOfWork(),
      workflowRuns,
      generation,
      clock: fixedClock('2026-09-16T12:05:00Z'),
    });
    await advanceWorkflowRun({ workflowRunId: run.id });
    const stored = (await workflowRuns.getForUpdate({} as Transaction, run.id))!;
    expect(stored.nodeRun('gen1').status).toBe('failed');
    expect(stored.nodeRun('gen3').status).toBe('failed');
    expect(stored.nodeRun('gen2').status).toBe('skipped');
    expect(stored.status).toBe('failed');
  });
  it('retries the whole task when generation is unavailable, instead of failing the node', async () => {
    const { advanceWorkflowRun, workflowRuns, generation, id } = await setup();
    const original = generation.start.bind(generation);
    let calls = 0;
    generation.start = async (actor, request) => {
      calls += 1;
      if (calls === 1) throw new AppError('unavailable', 'generation.unavailable', 'Try again.');
      return original(actor, request);
    };
    await expect(advanceWorkflowRun({ workflowRunId: id })).rejects.toMatchObject({ kind: 'unavailable' });
    const run = (await workflowRuns.getForUpdate({} as Transaction, id))!;
    const inFlight = run.nodeRuns.filter((n) => n.status === 'running');
    expect(inFlight.some((n) => n.generationRunId === null)).toBe(true);
  });
});
