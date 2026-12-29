import { describe, expect, it } from 'vitest';
import type { AssetId, RunId, UserId, WorkflowId, WorkflowRunId } from '@/server/kernel/domain/brand';
import { validateGraph } from './graph';
import { WorkflowRun, type WorkflowRunState } from './workflow-run';
const id = '11111111-1111-4111-8111-111111111111' as WorkflowRunId;
const workflowId = '22222222-2222-4222-8222-222222222222' as WorkflowId;
const ownerId = '33333333-3333-4333-8333-333333333333' as UserId;
const runId1 = '44444444-4444-4444-8444-444444444444' as RunId;
const runId3 = '55555555-5555-4555-8555-555555555555' as RunId;
const asset = '66666666-6666-4666-8666-666666666666' as AssetId;
const now = new Date('2026-09-16T12:00:00.000Z');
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
function newRun(): WorkflowRun {
  return WorkflowRun.create({ id, workflowId, ownerId, graph: threeNodeGraph(), quotedCredits: 30 }, now);
}
describe('WorkflowRun.create', () => {
  it('starts every generation node waiting', () => {
    const run = newRun();
    expect(run.status).toBe('running');
    expect(run.nodeRuns.map((n) => [n.nodeId, n.status])).toEqual([
      ['gen1', 'waiting'],
      ['gen2', 'waiting'],
      ['gen3', 'waiting'],
    ]);
  });
  it('refuses a graph with no generation nodes', () => {
    const graph = validateGraph({ nodes: [{ id: 'p', kind: 'prompt', text: 'hi' }], edges: [] });
    expect(() => WorkflowRun.create({ id, workflowId, ownerId, graph, quotedCredits: 0 }, now)).toThrow(
      /at least one generation node/,
    );
  });
});
describe('a run with a failure branch', () => {
  it('claims independent roots, skips downstream of a failure, and completes when another branch delivers', () => {
    const run = newRun();
    const claimed = run.claimReadyNodes();
    expect([...claimed].sort()).toEqual(['gen1', 'gen3']);
    expect(run.nodeRun('gen1').status).toBe('running');
    expect(run.nodeRun('gen3').status).toBe('running');
    expect(run.nodeRun('gen2').status).toBe('waiting');
    expect(run.claimReadyNodes()).toEqual([]);
    run.attachGenerationRun('gen1', runId1);
    run.attachGenerationRun('gen3', runId3);
    expect(run.nodeRun('gen1').generationRunId).toBe(runId1);
    run.failNode('gen1');
    run.completeNode('gen3', [asset]);
    expect(run.nodeRun('gen3').outputAssetIds).toEqual([asset]);
    const skipped = run.skipDownstreamOfFailures();
    expect(skipped).toEqual(['gen2']);
    expect(run.nodeRun('gen2').status).toBe('skipped');
    expect(run.readyToFinalize).toBe(true);
    run.finalize(now);
    expect(run.status).toBe('completed');
    expect(run.toState().finishedAt).toEqual(now);
  });
  it('fails the run when nothing was delivered', () => {
    const run = newRun();
    run.claimReadyNodes();
    run.failNode('gen1');
    run.failNode('gen3');
    run.skipDownstreamOfFailures();
    expect(run.readyToFinalize).toBe(true);
    run.finalize(now);
    expect(run.status).toBe('failed');
  });
  it('refuses to finalize while a node is still in flight', () => {
    const run = newRun();
    run.claimReadyNodes();
    expect(run.readyToFinalize).toBe(false);
    expect(() => run.finalize(now)).toThrow();
  });
});
describe('cancel', () => {
  it('cancels every unfinished node and reports which ones had a generation run open', () => {
    const run = newRun();
    run.claimReadyNodes();
    run.attachGenerationRun('gen1', runId1);
    const toCancelExternally = run.cancel(now);
    expect(toCancelExternally.map((n) => n.nodeId)).toEqual(['gen1']);
    expect(run.status).toBe('cancelled');
    expect(run.nodeRuns.map((n) => n.status)).toEqual(['cancelled', 'cancelled', 'cancelled']);
  });
  it('is a no-op to call twice: a second cancel is refused', () => {
    const run = newRun();
    run.cancel(now);
    expect(() => run.cancel(now)).toThrow(/cancelled/);
  });
});
describe('WorkflowRun.rehydrate', () => {
  function stateOf(run: WorkflowRun): WorkflowRunState {
    return run.toState();
  }
  it('round-trips a valid state', () => {
    const run = newRun();
    run.claimReadyNodes();
    const rehydrated = WorkflowRun.rehydrate(stateOf(run));
    expect(rehydrated.toState()).toEqual(run.toState());
  });
  it('refuses node runs that do not match the graph snapshot', () => {
    const state = stateOf(newRun());
    expect(() => WorkflowRun.rehydrate({ ...state, nodeRuns: state.nodeRuns.slice(1) })).toThrow(/do not match/);
  });
  it('refuses a completed run that delivered nothing', () => {
    const run = newRun();
    run.claimReadyNodes();
    run.failNode('gen1');
    run.failNode('gen3');
    run.skipDownstreamOfFailures();
    const state = { ...stateOf(run), status: 'completed' as const, finishedAt: now };
    expect(() => WorkflowRun.rehydrate(state)).toThrow(/delivered nothing/);
  });
  it('refuses a failed run that delivered something', () => {
    const run = newRun();
    run.claimReadyNodes();
    run.completeNode('gen1', [asset]);
    run.completeNode('gen3', [asset]);
    const claimed2 = run.claimReadyNodes();
    expect(claimed2).toEqual(['gen2']);
    run.completeNode('gen2', [asset]);
    const state = { ...stateOf(run), status: 'failed' as const, finishedAt: now };
    expect(() => WorkflowRun.rehydrate(state)).toThrow(/delivered something/);
  });
});
