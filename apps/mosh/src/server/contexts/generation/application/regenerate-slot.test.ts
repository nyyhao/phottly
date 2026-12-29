import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, LedgerEntryId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, recordingJobQueue, sequentialIds } from '@/server/kernel/testing/fakes';
import type { ModelKey } from '../domain/models/model-keys';
import type { PricingPolicy } from '../domain/models/pricing';
import { LEGACY_INPUT_VERSION } from '../domain/modes/mode-definition';
import { GenerationRun, type NewGenerationRun } from '../domain/run/generation-run';
import { makeRegenerateSlot, type RegenerateSlotCommand } from './regenerate-slot';
import { GENERATION_TASKS } from './tasks';
import {
  fakeAccounts,
  fakeCredits,
  fakeEntitlements,
  fakeModeration,
  fakeReferences,
  inMemoryRunQueries,
  inMemoryRuns,
  inMemoryModeSettings,
} from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const persona = '0190a000-0000-7000-8000-00000000000a' as PersonaId;
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
const t0 = new Date('2026-09-16T12:00:00Z');
const policy: PricingPolicy = { netUsdPerCredit: 0.000894529, targetGrossMargin: 0.4 };
function newRun(overrides: Partial<NewGenerationRun> = {}): NewGenerationRun {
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
    renderModel: 'nano-banana-2' as ModelKey,
    requestedOutputs: 3,
    pricing: {
      chargedCredits: 265,
      planningFeeCredits: 40,
      perOutputCredits: 75,
      chargeEntryId: '0190a000-0000-7000-8000-0000000000c1' as LedgerEntryId,
      allowance: null,
      teaser: false,
    },
    lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
    ...overrides,
  };
}
function postsParent(): GenerationRun {
  const run = GenerationRun.create(newRun(), t0);
  run.start(t0);
  run.applyPlans(
    run.slots.map((slot) => ({ title: `Scene ${slot.index}`, plan: { prompt: `p${slot.index}` } })),
    'skip_and_refund',
    t0,
  );
  run.beginSlotRender(0, t0);
  run.deliverSlot(0, '0190a000-0000-7000-8000-0000000000f1' as AssetId, t0);
  run.beginSlotRender(1, t0);
  return run;
}
function videoParent(): GenerationRun {
  const run = GenerationRun.create(
    newRun({
      mode: 'video',
      requestedOutputs: 1,
      renderModel: 'kling-3-0-video' as ModelKey,
      pricing: {
        chargedCredits: 500,
        planningFeeCredits: 0,
        perOutputCredits: 500,
        chargeEntryId: 'ledger-2' as LedgerEntryId,
        allowance: null,
        teaser: false,
      },
    }),
    t0,
  );
  run.start(t0);
  run.applyPlans([{ title: null, plan: null }], 'fail_run', t0);
  run.beginSlotRender(0, t0);
  run.deliverSlot(0, '0190a000-0000-7000-8000-0000000000f2' as AssetId, t0);
  return run;
}
function fitsParent(): GenerationRun {
  const run = GenerationRun.create(
    newRun({
      mode: 'ultrareal_selfies',
      requestedOutputs: 1,
      renderModel: 'gpt-image-2' as ModelKey,
      pricing: {
        chargedCredits: 30,
        planningFeeCredits: 0,
        perOutputCredits: 30,
        chargeEntryId: 'ledger-3' as LedgerEntryId,
        allowance: null,
        teaser: false,
      },
    }),
    t0,
  );
  run.start(t0);
  run.applyPlans([{ title: 'Fit 0', plan: { prompt: 'p' } }], 'skip_and_refund', t0);
  run.beginSlotRender(0, t0);
  run.deliverSlot(0, '0190a000-0000-7000-8000-0000000000f3' as AssetId, t0);
  return run;
}
function noPlanParent(): GenerationRun {
  const run = GenerationRun.create(
    newRun({
      requestedOutputs: 1,
      pricing: {
        chargedCredits: 115,
        planningFeeCredits: 40,
        perOutputCredits: 75,
        chargeEntryId: '0190a000-0000-7000-8000-0000000000c1' as LedgerEntryId,
        allowance: null,
        teaser: false,
      },
    }),
    t0,
  );
  run.start(t0);
  run.applyPlans([{ title: 'Scene 0', plan: null }], 'skip_and_refund', t0);
  run.beginSlotRender(0, t0);
  run.deliverSlot(0, '0190a000-0000-7000-8000-0000000000f4' as AssetId, t0);
  return run;
}
function setup(
  options: {
    entitlements?: Parameters<typeof fakeEntitlements>[0];
    allowanceAvailable?: boolean;
    moderation?: Parameters<typeof fakeModeration>[0];
  } = {},
) {
  const runs = inMemoryRuns();
  const runQueries = inMemoryRunQueries(runs);
  const credits = fakeCredits({ [owner]: 10000 });
  const accounts = fakeAccounts();
  const entitlements = fakeEntitlements(options.entitlements, { allowanceAvailable: options.allowanceAvailable });
  const moderation = fakeModeration(options.moderation);
  const references = fakeReferences({ personas: [{ id: persona, ownerId: owner }] });
  const queue = recordingJobQueue();
  const regenerateSlot = makeRegenerateSlot({
    uow: immediateUnitOfWork(),
    runs,
    runQueries,
    credits,
    accounts,
    entitlements,
    moderation,
    references,
    queue,
    clock: fixedClock(t0),
    ids: sequentialIds(),
    modeSettings: inMemoryModeSettings(),
    pricingPolicy: policy,
  });
  return { runs, credits, entitlements, moderation, queue, regenerateSlot };
}
function command(overrides: Partial<RegenerateSlotCommand> = {}): RegenerateSlotCommand {
  return {
    actor: user,
    runId: '0190a000-0000-7000-8000-0000000000a1' as RunId,
    slotIndex: 0,
    clientRequestId: 'regen-1',
    ...overrides,
  };
}
describe('regenerateSlot', () => {
  it('creates a one-output child run that reuses the slot plan, priced without a planning fee', async () => {
    const { runs, credits, queue, regenerateSlot } = setup();
    await runs.insert({} as never, postsParent());
    const result = await regenerateSlot(command());
    expect(result).toEqual({ runId: expect.any(String), status: 'queued', chargedCredits: 75, created: true });
    const child = runs.all().find((run) => run.id === result.runId)!;
    expect(child.toState()).toMatchObject({
      mode: 'posts',
      modeVersion: 1,
      surface: 'studio',
      subjectPersonaId: persona,
      renderModel: 'nano-banana-2',
      input: {},
      lineage: { parentRunId: '0190a000-0000-7000-8000-0000000000a1', parentSlotIndex: 0 },
      pricing: { chargedCredits: 75, planningFeeCredits: 0, perOutputCredits: 75, allowance: null },
    });
    expect(child.slots).toEqual([expect.objectContaining({ title: 'Scene 0', plan: { prompt: 'p0' } })]);
    expect(credits.movements).toEqual([
      {
        kind: 'spend',
        userId: owner,
        runId: result.runId,
        credits: 75,
        idempotencyKey: `run:${result.runId}:charge`,
      },
    ]);
    expect(queue.jobs).toEqual([
      {
        task: GENERATION_TASKS.executeRun.name,
        payload: { runId: result.runId },
        options: { jobKey: `run:${result.runId}`, maxAttempts: 3 },
      },
    ]);
  });
  it('returns the existing child for a retried request without charging again', async () => {
    const { runs, credits, regenerateSlot } = setup();
    await runs.insert({} as never, postsParent());
    const first = await regenerateSlot(command());
    const retry = await regenerateSlot(command());
    expect(retry).toEqual({ ...first, created: false });
    expect(credits.movements).toHaveLength(1);
  });
  it('is free against the Maison allowance, and records which run used it', async () => {
    const { runs, credits, regenerateSlot } = setup({ allowanceAvailable: true });
    await runs.insert({} as never, postsParent());
    const result = await regenerateSlot(command());
    expect(result.chargedCredits).toBe(0);
    expect(credits.movements).toHaveLength(0);
    const child = runs.all().find((run) => run.id === result.runId)!;
    expect(child.pricing).toMatchObject({ chargedCredits: 0, allowance: 'maison_regen', chargeEntryId: null });
  });
  it('charges normally when the allowance is unavailable', async () => {
    const { runs, credits, regenerateSlot } = setup({ allowanceAvailable: false });
    await runs.insert({} as never, postsParent());
    const result = await regenerateSlot(command());
    expect(result.chargedCredits).toBe(75);
    expect(credits.movements).toHaveLength(1);
  });
  it("is not_found for another owner's run", async () => {
    const { runs, regenerateSlot } = setup();
    const parent = postsParent();
    const foreign = GenerationRun.rehydrate({ ...parent.toState(), ownerId: stranger });
    await runs.insert({} as never, foreign);
    await expect(regenerateSlot(command())).rejects.toMatchObject({ code: 'generation.run_not_found' });
  });
  it('is not_found for a run that does not exist', async () => {
    const { regenerateSlot } = setup();
    await expect(
      regenerateSlot(command({ runId: '0190a000-0000-7000-8000-000000009999' as RunId })),
    ).rejects.toMatchObject({
      code: 'generation.run_not_found',
    });
  });
  it('refuses a system actor', async () => {
    const { regenerateSlot } = setup();
    await expect(regenerateSlot(command({ actor: { kind: 'system', name: 'cron' } }))).rejects.toMatchObject({
      code: 'generation.actor_not_user',
    });
  });
  it('refuses a mode whose regeneration is disallowed', async () => {
    const { runs, regenerateSlot } = setup();
    await runs.insert({} as never, videoParent());
    await expect(regenerateSlot(command())).rejects.toMatchObject({ code: 'generation.regeneration_not_allowed' });
  });
  it('refuses a slot that is not delivered', async () => {
    const { runs, regenerateSlot } = setup();
    await runs.insert({} as never, postsParent());
    await expect(regenerateSlot(command({ slotIndex: 1 }))).rejects.toMatchObject({
      code: 'generation.slot_not_regenerable',
    });
  });
  it('refuses a delivered slot that carries no plan', async () => {
    const { runs, regenerateSlot } = setup();
    await runs.insert({} as never, noPlanParent());
    await expect(regenerateSlot(command())).rejects.toMatchObject({ code: 'generation.slot_not_regenerable' });
  });
  it('refuses a run whose input predates the mode schema', async () => {
    const { runs, regenerateSlot } = setup();
    const legacy = GenerationRun.rehydrate({ ...postsParent().toState(), modeVersion: LEGACY_INPUT_VERSION });
    await runs.insert({} as never, legacy);
    await expect(regenerateSlot(command())).rejects.toMatchObject({ code: 'generation.slot_not_regenerable' });
  });
  it('refuses an out-of-range slot index', async () => {
    const { runs, regenerateSlot } = setup();
    await runs.insert({} as never, postsParent());
    await expect(regenerateSlot(command({ slotIndex: 9 }))).rejects.toMatchObject({
      code: 'generation.slot_not_regenerable',
    });
  });
  it('refuses when the account is blocked', async () => {
    const { runs, regenerateSlot } = setup({ moderation: { blocked: true } });
    await runs.insert({} as never, postsParent());
    await expect(regenerateSlot(command())).rejects.toMatchObject({ code: 'moderation.account_blocked' });
  });
  it('re-checks the entitlement, refusing when it is missing and accepting once granted', async () => {
    const missing = setup();
    await missing.runs.insert({} as never, fitsParent());
    await expect(missing.regenerateSlot(command())).rejects.toMatchObject({
      code: 'generation.entitlement_missing',
    });
    const granted = setup({ entitlements: ['ultrareal_modes'] });
    await granted.runs.insert({} as never, fitsParent());
    await expect(granted.regenerateSlot(command())).resolves.toMatchObject({ created: true });
  });
});
