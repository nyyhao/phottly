import { describe, expect, it } from 'vitest';
import type { AssetId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, recordingJobQueue } from '@/server/kernel/testing/fakes';
import { GenerationRun, type NewGenerationRun } from '../domain/run/generation-run';
import { makeSweepStuckRuns } from './sweep-stuck-runs';
import { GENERATION_TASKS } from './tasks';
import { fakeProviderCalls, fakeStuckRuns, inMemoryRuns } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const persona = '0190a000-0000-7000-8000-00000000000a' as PersonaId;
const t0 = new Date('2026-09-16T12:00:00Z');
function baseRun(overrides: Partial<NewGenerationRun> = {}): NewGenerationRun {
  return {
    id: '0190a000-0000-7000-8000-0000000000a1' as RunId,
    ownerId: owner,
    mode: 'posts',
    modeVersion: 1,
    surface: 'studio',
    subjectPersonaId: persona,
    origin: 'web',
    clientRequestId: null,
    input: {},
    renderModel: 'nano-banana-2',
    requestedOutputs: 3,
    pricing: {
      chargedCredits: 0,
      planningFeeCredits: 0,
      perOutputCredits: 0,
      chargeEntryId: null,
      allowance: null,
      teaser: true,
    },
    lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
    ...overrides,
  };
}
function setup(stuckIds: readonly RunId[]) {
  const runs = inMemoryRuns();
  const providerCalls = fakeProviderCalls();
  const queue = recordingJobQueue();
  const clock = fixedClock(t0);
  const sweepStuckRuns = makeSweepStuckRuns({
    stuckRuns: fakeStuckRuns(stuckIds),
    uow: immediateUnitOfWork(),
    runs,
    providerCalls,
    queue,
    clock,
    staleAfterMs: 15 * 60000,
  });
  return { runs, providerCalls, queue, sweepStuckRuns };
}
describe('sweepStuckRuns', () => {
  it('enqueues execute-run for a run still queued - its start job was lost before it ever ran', async () => {
    const run = GenerationRun.create(baseRun(), t0);
    const { runs, queue, sweepStuckRuns } = setup([run.id]);
    await runs.insert({} as never, run);
    const result = await sweepStuckRuns();
    expect(result).toEqual({ swept: 1 });
    expect(queue.jobs).toEqual([
      {
        task: GENERATION_TASKS.executeRun.name,
        payload: { runId: run.id },
        options: { jobKey: `run:${run.id}`, maxAttempts: 3 },
      },
    ]);
  });
  it('enqueues execute-run for a run still stuck in planning', async () => {
    const run = GenerationRun.create(baseRun(), t0);
    run.start(t0);
    const { runs, queue, sweepStuckRuns } = setup([run.id]);
    await runs.insert({} as never, run);
    const result = await sweepStuckRuns();
    expect(result).toEqual({ swept: 1 });
    expect(queue.jobs).toEqual([
      {
        task: GENERATION_TASKS.executeRun.name,
        payload: { runId: run.id },
        options: { jobKey: `run:${run.id}`, maxAttempts: 3 },
      },
    ]);
  });
  it('enqueues finalize-run when every slot is already terminal but the run never finalized', async () => {
    const run = GenerationRun.create(baseRun(), t0);
    run.start(t0);
    run.applyPlans(
      run.slots.map((slot) => ({ title: `S${slot.index}`, plan: { prompt: 'p' } })),
      'skip_and_refund',
      t0,
    );
    for (const slot of run.slots) {
      run.beginSlotRender(slot.index, t0);
      run.deliverSlot(slot.index, `0190a000-0000-7000-8000-0000000000f${slot.index}` as AssetId, t0);
    }
    const { runs, queue, sweepStuckRuns } = setup([run.id]);
    await runs.insert({} as never, run);
    await sweepStuckRuns();
    expect(queue.jobs).toEqual([
      {
        task: GENERATION_TASKS.finalizeRun.name,
        payload: { runId: run.id },
        options: { jobKey: `run:${run.id}:finalize`, maxAttempts: 5 },
      },
    ]);
  });
  it('enqueues render-slot for every pending or rendering slot otherwise', async () => {
    const run = GenerationRun.create(baseRun({ requestedOutputs: 2 }), t0);
    run.start(t0);
    run.applyPlans(
      run.slots.map((slot) => ({ title: `S${slot.index}`, plan: { prompt: 'p' } })),
      'skip_and_refund',
      t0,
    );
    run.beginSlotRender(0, t0);
    const { runs, queue, sweepStuckRuns } = setup([run.id]);
    await runs.insert({} as never, run);
    await sweepStuckRuns();
    expect(queue.jobs.map((job) => job.task)).toEqual([
      GENERATION_TASKS.renderSlot.name,
      GENERATION_TASKS.renderSlot.name,
    ]);
    expect(queue.jobs.map((job) => job.payload)).toEqual([
      { runId: run.id, slotIndex: 0 },
      { runId: run.id, slotIndex: 1 },
    ]);
  });
  it("closes a terminal slot's leftover open render call instead of leaking its lease", async () => {
    const run = GenerationRun.create(baseRun({ requestedOutputs: 1 }), t0);
    run.start(t0);
    run.applyPlans([{ title: 'S0', plan: { prompt: 'p' } }], 'skip_and_refund', t0);
    run.beginSlotRender(0, t0);
    run.deliverSlot(0, '0190a000-0000-7000-8000-0000000000f0' as AssetId, t0);
    const { runs, providerCalls, sweepStuckRuns } = setup([run.id]);
    await runs.insert({} as never, run);
    const stray = await providerCalls.openRenderCall({ runId: run.id, slotIndex: 0, model: 'nano-banana-2' });
    await sweepStuckRuns();
    expect(providerCalls.calls.find((call) => call.callId === stray!.callId)!.status).toBe('failed');
  });
  it('never fails a run for being old: a run that already ended is left alone', async () => {
    const run = GenerationRun.create(baseRun(), t0);
    run.start(t0);
    run.fail('internal', t0);
    const { runs, queue, sweepStuckRuns } = setup([run.id]);
    await runs.insert({} as never, run);
    const result = await sweepStuckRuns();
    expect(result).toEqual({ swept: 0 });
    expect(queue.jobs).toEqual([]);
    expect(run.status).toBe('failed');
  });
  it('skips a run id the query returned that no longer exists, without throwing', async () => {
    const missing = '0190a000-0000-7000-8000-0000000000ff' as RunId;
    const { queue, sweepStuckRuns } = setup([missing]);
    await expect(sweepStuckRuns()).resolves.toEqual({ swept: 0 });
    expect(queue.jobs).toEqual([]);
  });
});
