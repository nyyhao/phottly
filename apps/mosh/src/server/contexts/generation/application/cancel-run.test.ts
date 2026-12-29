import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, LedgerEntryId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, recordingJobQueue } from '@/server/kernel/testing/fakes';
import { GenerationRun, type NewGenerationRun } from '../domain/run/generation-run';
import { makeCancelRun } from './cancel-run';
import { GENERATION_TASKS } from './tasks';
import {
  fakeAccounts,
  fakeCredits,
  fakeEntitlements,
  fakeMedia,
  fakeProviderCalls,
  fakeRunLifecycle,
  inMemoryRuns,
} from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const persona = '0190a000-0000-7000-8000-00000000000a' as PersonaId;
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
const admin: Actor = { kind: 'user', userId: owner, isAdmin: true };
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
      chargedCredits: 225,
      planningFeeCredits: 0,
      perOutputCredits: 75,
      chargeEntryId: '0190a000-0000-7000-8000-0000000000c1' as LedgerEntryId,
      allowance: null,
      teaser: false,
    },
    lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
    ...overrides,
  };
}
function setup() {
  const runs = inMemoryRuns();
  const credits = fakeCredits({ [owner]: 10000 });
  const accounts = fakeAccounts();
  const entitlements = fakeEntitlements();
  const media = fakeMedia();
  const providerCalls = fakeProviderCalls();
  const queue = recordingJobQueue();
  const clock = fixedClock(t0);
  const lifecycle = fakeRunLifecycle();
  const cancelRun = makeCancelRun({
    lifecycle,
    uow: immediateUnitOfWork(),
    runs,
    credits,
    accounts,
    entitlements,
    providerCalls,
    media,
    queue,
    clock,
  });
  return { runs, credits, accounts, media, providerCalls, queue, lifecycle, cancelRun };
}
describe('cancelRun', () => {
  it('cancels a queued run and refunds the whole charge', async () => {
    const { runs, credits, queue, lifecycle, cancelRun } = setup();
    const run = GenerationRun.create(baseRun(), t0);
    await runs.insert({} as never, run);
    const view = await cancelRun(user, run.id);
    expect(view.status).toBe('cancelled');
    expect(view.slots.every((slot) => slot.status === 'cancelled')).toBe(true);
    expect(lifecycle.ended).toEqual([{ runId: run.id, status: 'cancelled' }]);
    expect(credits.movements).toEqual([
      { kind: 'refund', userId: owner, runId: run.id, credits: 225, idempotencyKey: `run:${run.id}:refund` },
    ]);
    expect(queue.jobs).toEqual([
      {
        task: GENERATION_TASKS.cancelProviderTasks.name,
        payload: { runId: run.id },
        options: { jobKey: `run:${run.id}:cancel`, maxAttempts: 3 },
      },
    ]);
  });
  it("keeps a delivered slot and refunds the rest per output, when an admin cancels another owner's run", async () => {
    const { runs, credits, providerCalls, cancelRun } = setup();
    const run = GenerationRun.create(baseRun({ ownerId: stranger }), t0);
    run.start(t0);
    run.applyPlans(
      run.slots.map((slot) => ({ title: `S${slot.index}`, plan: { prompt: 'p' } })),
      'skip_and_refund',
      t0,
    );
    run.beginSlotRender(0, t0);
    run.deliverSlot(0, '0190a000-0000-7000-8000-0000000000f1' as AssetId, t0);
    run.beginSlotRender(1, t0);
    await runs.insert({} as never, run);
    const openCall = await providerCalls.openRenderCall({ runId: run.id, slotIndex: 1, model: 'nano-banana-2' });
    const view = await cancelRun(admin, run.id);
    expect(view.slots.map((slot) => slot.status)).toEqual(['delivered', 'cancelled', 'cancelled']);
    expect(view.failure).toMatchObject({ code: 'cancelled_by_admin' });
    expect(credits.movements).toEqual([
      { kind: 'refund', userId: stranger, runId: run.id, credits: 150, idempotencyKey: `run:${run.id}:refund` },
    ]);
    expect(providerCalls.calls.find((call) => call.callId === openCall!.callId)!.status).toBe('cancelled');
  });
  it('is idempotent: a finished run is returned unchanged, without a second refund or job', async () => {
    const { runs, credits, queue, cancelRun } = setup();
    const run = GenerationRun.create(baseRun(), t0);
    await runs.insert({} as never, run);
    const first = await cancelRun(user, run.id);
    const second = await cancelRun(user, run.id);
    expect(second).toEqual(first);
    expect(credits.movements).toHaveLength(1);
    expect(queue.jobs).toHaveLength(1);
  });
  it("is not_found for another owner's run", async () => {
    const { runs, cancelRun } = setup();
    const run = GenerationRun.create(baseRun({ ownerId: stranger }), t0);
    await runs.insert({} as never, run);
    await expect(cancelRun(user, run.id)).rejects.toMatchObject({ code: 'generation.run_not_found' });
  });
  it('is not_found for a run that does not exist', async () => {
    const { cancelRun } = setup();
    await expect(cancelRun(user, '0190a000-0000-7000-8000-000000009999' as RunId)).rejects.toMatchObject({
      code: 'generation.run_not_found',
    });
  });
  it('refuses a system actor', async () => {
    const { cancelRun } = setup();
    await expect(
      cancelRun({ kind: 'system', name: 'cron' }, '0190a000-0000-7000-8000-000000009999' as RunId),
    ).rejects.toMatchObject({
      code: 'generation.actor_not_user',
    });
  });
});
