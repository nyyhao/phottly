import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, LedgerEntryId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import { fixedClock, immediateUnitOfWork, recordingJobQueue, sequentialIds } from '@/server/kernel/testing/fakes';
import { GenerationRun } from '../domain/run/generation-run';
import { makeExecuteRun } from './execute-run';
import { makeFailRun } from './fail-run';
import { makeFinalizeRun } from './finalize-run';
import { makeRenderSlot } from './render-slot';
import { makeStartRun, type StartRunCommand } from './start-run';
import { GENERATION_TASKS } from './tasks';
import {
  fakeAccounts,
  fakeAdapters,
  fakeCredits,
  fakeEntitlements,
  fakeMedia,
  fakeModeration,
  fakePersonas,
  fakeProviderCalls,
  fakeReferences,
  fakeRunLifecycle,
  inMemoryRuns,
  inMemoryModeSettings,
} from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const persona = '0190a000-0000-7000-8000-00000000000a' as PersonaId;
const anchorPhoto = '0190a000-0000-7000-8000-0000000000a1' as AssetId;
const anglePhoto = '0190a000-0000-7000-8000-0000000000a2' as AssetId;
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
function world(
  options: {
    moderation?: Parameters<typeof fakeModeration>[0];
    providerLimit?: number;
  } = {},
) {
  const runs = inMemoryRuns();
  const credits = fakeCredits({ [owner]: 10000 });
  const accounts = fakeAccounts();
  const moderation = fakeModeration(options.moderation);
  const media = fakeMedia();
  const adapters = fakeAdapters();
  const providerCalls = fakeProviderCalls({ limit: options.providerLimit });
  const queue = recordingJobQueue();
  const clock = fixedClock('2026-09-16T12:00:00Z');
  const lifecycle = fakeRunLifecycle();
  const common = {
    uow: immediateUnitOfWork(),
    runs,
    queue,
    clock,
    media,
    personas: fakePersonas({ [persona]: { anchorAssetId: anchorPhoto, angleAssetIds: [anglePhoto] } }),
    credits,
    accounts,
    entitlements: fakeEntitlements(),
    moderation,
    lifecycle,
  };
  const startRun = makeStartRun({
    ...common,
    references: fakeReferences({ personas: [{ id: persona, ownerId: owner }] }),
    ids: sequentialIds(),
    modeSettings: inMemoryModeSettings(),
    pricingPolicy: { netUsdPerCredit: 0.000894529, targetGrossMargin: 0.4 },
  });
  const executeRun = makeExecuteRun({ ...common, adapters });
  const renderSlot = makeRenderSlot({ ...common, adapters, providerCalls });
  const finalizeRun = makeFinalizeRun(common);
  const failRun = makeFailRun({ ...common, providerCalls });
  async function drain(max = 100): Promise<string[]> {
    const ran: string[] = [];
    while (queue.jobs.length > 0 && ran.length < max) {
      const job = queue.jobs.shift()!;
      ran.push(`${job.task}${'slotIndex' in job.payload ? `#${String(job.payload.slotIndex)}` : ''}`);
      const runId = job.payload.runId as RunId;
      if (job.task === GENERATION_TASKS.executeRun.name) await executeRun({ runId });
      if (job.task === GENERATION_TASKS.renderSlot.name)
        await renderSlot({ runId, slotIndex: job.payload.slotIndex as number });
      if (job.task === GENERATION_TASKS.finalizeRun.name) await finalizeRun({ runId });
    }
    return ran;
  }
  const run = (id: RunId) => runs.all().find((candidate) => candidate.id === id)!;
  return {
    startRun,
    executeRun,
    renderSlot,
    finalizeRun,
    failRun,
    drain,
    run,
    runs,
    credits,
    accounts,
    moderation,
    media,
    adapters,
    providerCalls,
    queue,
    lifecycle,
  };
}
function posts(overrides: Partial<StartRunCommand> = {}): StartRunCommand {
  return {
    actor: user,
    mode: 'posts',
    surface: 'studio',
    subjectPersonaId: persona,
    outputs: 3,
    input: {},
    clientRequestId: null,
    origin: 'web',
    ...overrides,
  };
}
describe('run execution', () => {
  it('plans, renders every slot, stores outputs and completes without a refund', async () => {
    const w = world();
    const { runId, chargedCredits } = await w.startRun(posts());
    const ran = await w.drain();
    expect(ran).toEqual([
      GENERATION_TASKS.executeRun.name,
      `${GENERATION_TASKS.renderSlot.name}#0`,
      `${GENERATION_TASKS.renderSlot.name}#1`,
      `${GENERATION_TASKS.renderSlot.name}#2`,
      GENERATION_TASKS.finalizeRun.name,
    ]);
    const run = w.run(runId);
    expect(run.status).toBe('completed');
    expect(run.slots.map((slot) => [slot.status, slot.title])).toEqual([
      ['delivered', 'Scene 0'],
      ['delivered', 'Scene 1'],
      ['delivered', 'Scene 2'],
    ]);
    expect(run.slots.map((slot) => slot.assetId)).toEqual(w.media.stored.map((output) => output.assetId));
    expect(w.credits.movements.map((movement) => movement.kind)).toEqual(['spend']);
    expect(chargedCredits).toBe(40 + 75 * 3);
    expect(w.providerCalls.calls.map((call) => call.status)).toEqual(['succeeded', 'succeeded', 'succeeded']);
  });
  it('signs the persona photos, angles included, at planning and render time', async () => {
    const w = world();
    await w.startRun(posts());
    await w.drain();
    expect(w.media.signed).toContainEqual([anchorPhoto, anglePhoto]);
  });
  it('refunds each undelivered slot and keeps the planning fee', async () => {
    const w = world({ moderation: { blockOutputs: [1] } });
    w.adapters.render = async ({ slot }) =>
      slot.index === 2
        ? { kind: 'failed', failureCode: 'provider_error' }
        : { kind: 'delivered', content: { bytes: new Uint8Array([1]), contentType: 'image/jpeg' } };
    const { runId } = await w.startRun(posts());
    await w.drain();
    const run = w.run(runId);
    expect(run.status).toBe('completed');
    expect(run.slots.map((slot) => slot.status)).toEqual(['delivered', 'blocked', 'failed']);
    expect(w.media.stored).toHaveLength(1);
    expect(w.credits.movements.at(-1)).toMatchObject({
      kind: 'refund',
      credits: 75 * 2,
      idempotencyKey: `run:${runId}:refund`,
    });
    expect(run.pricing.refundEntryId).toBe('ledger-2');
  });
  it('refunds everything and fails when nothing was delivered', async () => {
    const w = world();
    w.adapters.render = async () => ({ kind: 'refused' });
    const { runId, chargedCredits } = await w.startRun(posts());
    await w.drain();
    expect(w.run(runId).toState()).toMatchObject({ status: 'failed', failure: { code: 'moderation_blocked' } });
    expect(w.credits.movements.at(-1)).toMatchObject({ kind: 'refund', credits: chargedCredits });
  });
  it('logs each provider refusal to moderation, and only refusals', async () => {
    const w = world({ moderation: { blockOutputs: [1] } });
    w.adapters.render = async ({ slot }) =>
      slot.index === 0
        ? { kind: 'refused' }
        : { kind: 'delivered', content: { bytes: new Uint8Array([1]), contentType: 'image/jpeg' } };
    const { runId } = await w.startRun(posts());
    await w.drain();
    expect(w.moderation.checks.filter((check) => check.kind === 'provider_refusal')).toEqual([
      { kind: 'provider_refusal', runId, values: ['0'] },
    ]);
  });
  it('skips and refunds slots the planner could not fill', async () => {
    const w = world();
    w.adapters.plan = async () => [{ title: 'Only one', plan: { prompt: 'x' } }];
    const { runId } = await w.startRun(posts());
    const ran = await w.drain();
    expect(ran.filter((task) => task.startsWith(GENERATION_TASKS.renderSlot.name))).toEqual([
      `${GENERATION_TASKS.renderSlot.name}#0`,
    ]);
    expect(w.run(runId).slots.map((slot) => slot.status)).toEqual(['delivered', 'skipped', 'skipped']);
    expect(w.credits.movements.at(-1)).toMatchObject({ kind: 'refund', credits: 150 });
  });
  it('fails and fully refunds a run whose planner refuses for good', async () => {
    const w = world();
    w.adapters.plan = async () => {
      throw new AppError('invalid', 'planner.refused', 'no');
    };
    const { runId, chargedCredits } = await w.startRun(posts());
    await w.drain();
    expect(w.run(runId).toState()).toMatchObject({ status: 'failed', failure: { code: 'planning_failed' } });
    expect(w.credits.movements.at(-1)).toMatchObject({ kind: 'refund', credits: chargedCredits });
  });
  it('lets a retryable planner error reach the queue without touching the run', async () => {
    const w = world();
    w.adapters.plan = async () => {
      throw new AppError('unavailable', 'provider.down', 'later');
    };
    const { runId } = await w.startRun(posts());
    await expect(w.drain()).rejects.toMatchObject({ kind: 'unavailable' });
    expect(w.run(runId).toState()).toMatchObject({ status: 'running', stage: 'planning' });
  });
  it('does not plan twice when execution is retried after the plans were stored', async () => {
    const w = world();
    const { runId } = await w.startRun(posts());
    await w.executeRun({ runId });
    await w.executeRun({ runId });
    expect(w.adapters.planCalls).toBe(1);
  });
  it('renders a regenerated run without calling the planner: its slot already carries the reused plan', async () => {
    const w = world();
    const runId = '00000000-0000-7000-8000-000000000999' as RunId;
    const run = GenerationRun.create(
      {
        id: runId,
        ownerId: owner,
        mode: 'posts',
        modeVersion: 1,
        surface: 'studio',
        subjectPersonaId: persona,
        origin: 'web',
        clientRequestId: null,
        input: {},
        renderModel: 'nano-banana-2',
        requestedOutputs: 1,
        plans: [{ title: 'Scene 0', plan: { prompt: 'reused' } }],
        pricing: {
          chargedCredits: 75,
          planningFeeCredits: 0,
          perOutputCredits: 75,
          chargeEntryId: 'ledger-regen-1' as LedgerEntryId,
          allowance: null,
          teaser: false,
        },
        lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
      },
      new Date('2026-09-16T12:00:00Z'),
    );
    await w.runs.insert({} as never, run);
    await w.executeRun({ runId });
    await w.drain();
    expect(w.adapters.planCalls).toBe(0);
    expect(w.run(runId).slots).toEqual([expect.objectContaining({ status: 'delivered', title: 'Scene 0' })]);
  });
  it('renders the anchor slot first and hands its output to the others', async () => {
    const w = world();
    const { runId } = await w.startRun(posts({ mode: 'ugc_reaction', surface: 'ugc', outputs: 3 }));
    const ran = await w.drain();
    expect(ran).toEqual([
      GENERATION_TASKS.executeRun.name,
      `${GENERATION_TASKS.renderSlot.name}#0`,
      `${GENERATION_TASKS.renderSlot.name}#1`,
      `${GENERATION_TASKS.renderSlot.name}#2`,
      GENERATION_TASKS.finalizeRun.name,
    ]);
    const anchorAsset = w.run(runId).slots[0]!.assetId;
    expect(w.adapters.renderCalls.map((call) => call.anchorUrl)).toEqual([
      null,
      `https://signed.example/${anchorAsset}`,
      `https://signed.example/${anchorAsset}`,
    ]);
  });
  it('resumes the provider task a crashed attempt submitted instead of paying again', async () => {
    const w = world();
    const { runId } = await w.startRun(posts({ outputs: 3 }));
    await w.executeRun({ runId });
    let attempt = 0;
    w.adapters.render = async ({ onSubmitted, resume }) => {
      attempt += 1;
      if (!resume) await onSubmitted({ provider: 'poyo', taskId: 'task-1', isFallback: false });
      if (attempt === 1) throw new AppError('unavailable', 'provider.timeout', 'later');
      return { kind: 'delivered', content: { bytes: new Uint8Array([1]), contentType: 'image/jpeg' } };
    };
    await expect(w.renderSlot({ runId, slotIndex: 0 })).rejects.toMatchObject({ kind: 'unavailable' });
    await w.renderSlot({ runId, slotIndex: 0 });
    expect(w.adapters.renderCalls.map((call) => call.resume)).toEqual([
      null,
      { provider: 'poyo', taskId: 'task-1', isFallback: false },
    ]);
    expect(w.providerCalls.calls).toHaveLength(1);
    expect(w.run(runId).slots[0]!.status).toBe('delivered');
  });
  it('defers a render while the provider group is at its limit', async () => {
    const w = world({ providerLimit: 0 });
    const { runId } = await w.startRun(posts());
    await w.executeRun({ runId });
    await expect(w.renderSlot({ runId, slotIndex: 0 })).resolves.toBe('deferred');
    expect(w.adapters.renderCalls).toHaveLength(0);
  });
  it('drops a late output when the run was cancelled mid-render', async () => {
    const w = world();
    const { runId } = await w.startRun(posts());
    await w.executeRun({ runId });
    w.adapters.render = async () => {
      const run = w.run(runId);
      run.cancel('owner', new Date('2026-09-16T12:01:00Z'));
      await w.runs.save({} as never, run);
      return { kind: 'delivered', content: { bytes: new Uint8Array([1]), contentType: 'image/jpeg' } };
    };
    await w.renderSlot({ runId, slotIndex: 0 });
    expect(w.run(runId).toState()).toMatchObject({ status: 'cancelled' });
    expect(w.run(runId).slots[0]!.status).toBe('cancelled');
  });
  it('ignores tasks for runs that already ended', async () => {
    const w = world();
    const { runId } = await w.startRun(posts());
    const run = w.run(runId);
    run.cancel('owner', new Date('2026-09-16T12:01:00Z'));
    await w.runs.save({} as never, run);
    await w.executeRun({ runId });
    await expect(w.renderSlot({ runId, slotIndex: 0 })).resolves.toBe('done');
    expect(w.adapters.planCalls).toBe(0);
    expect(w.adapters.renderCalls).toHaveLength(0);
  });
  it('settles once, however many times finalize runs', async () => {
    const w = world();
    w.adapters.render = async () => ({ kind: 'failed', failureCode: 'provider_error' });
    const { runId } = await w.startRun(posts());
    await w.drain();
    await w.finalizeRun({ runId });
    await w.finalizeRun({ runId });
    expect(w.credits.movements.filter((movement) => movement.kind === 'refund')).toHaveLength(1);
  });
  it('releases the teaser when a teaser run delivers nothing', async () => {
    const w = world();
    w.adapters.render = async () => ({ kind: 'failed', failureCode: 'provider_error' });
    await w.startRun(posts({ input: { teaser: true } }));
    expect(w.accounts.teaserClaims).toHaveLength(1);
    await w.drain();
    expect(w.accounts.teaserClaims).toHaveLength(0);
    expect(w.credits.movements).toHaveLength(0);
  });
  it('fails a slot whose render task gave up, and finalizes when it was the last one', async () => {
    const w = world();
    const { runId } = await w.startRun(posts({ outputs: 3 }));
    await w.executeRun({ runId });
    w.queue.jobs.length = 0;
    await w.renderSlot({ runId, slotIndex: 0 });
    await w.renderSlot({ runId, slotIndex: 1 });
    w.queue.jobs.length = 0;
    await w.failRun({ runId, slotIndex: 2, failureCode: 'timeout' });
    await w.drain();
    expect(w.run(runId).slots.map((slot) => slot.status)).toEqual(['delivered', 'delivered', 'failed']);
    expect(w.run(runId).status).toBe('completed');
    expect(w.credits.movements.at(-1)).toMatchObject({ kind: 'refund', credits: 75 });
  });
  it("closes only the failed slot's open render call, leaving other open slots' leases alone", async () => {
    const w = world();
    const { runId } = await w.startRun(posts({ outputs: 3 }));
    await w.executeRun({ runId });
    const model = w.run(runId).toState().renderModel!;
    const call0 = await w.providerCalls.openRenderCall({ runId, slotIndex: 0, model });
    const call1 = await w.providerCalls.openRenderCall({ runId, slotIndex: 1, model });
    w.queue.jobs.length = 0;
    await w.failRun({ runId, slotIndex: 0, failureCode: 'timeout' });
    expect(w.providerCalls.calls.find((call) => call.callId === call0!.callId)!.status).toBe('failed');
    expect(w.providerCalls.calls.find((call) => call.callId === call1!.callId)!.status).toBe('open');
  });
  it('closes every open render call when the whole run fails', async () => {
    const w = world();
    const { runId } = await w.startRun(posts({ outputs: 3 }));
    await w.executeRun({ runId });
    const model = w.run(runId).toState().renderModel!;
    await w.providerCalls.openRenderCall({ runId, slotIndex: 0, model });
    await w.providerCalls.openRenderCall({ runId, slotIndex: 1, model });
    w.queue.jobs.length = 0;
    await w.failRun({ runId, failureCode: 'internal' });
    expect(w.providerCalls.calls.every((call) => call.status === 'failed')).toBe(true);
  });
  it('signals each ending exactly once: completion, cancellation, planning failure, a task that gave up', async () => {
    const completed = world();
    const done = await completed.startRun(posts());
    await completed.drain();
    await completed.finalizeRun({ runId: done.runId });
    expect(completed.lifecycle.ended).toEqual([{ runId: done.runId, status: 'completed' }]);
    const refused = world();
    refused.adapters.plan = async () => {
      throw new AppError('invalid', 'planner.refused', 'no');
    };
    const failed = await refused.startRun(posts());
    await refused.drain();
    expect(refused.lifecycle.ended).toEqual([{ runId: failed.runId, status: 'failed' }]);
    const gaveUp = world();
    const abandoned = await gaveUp.startRun(posts());
    await gaveUp.failRun({ runId: abandoned.runId, failureCode: 'internal' });
    await gaveUp.failRun({ runId: abandoned.runId, failureCode: 'internal' });
    await gaveUp.drain();
    expect(gaveUp.lifecycle.ended).toEqual([{ runId: abandoned.runId, status: 'failed' }]);
  });
});
