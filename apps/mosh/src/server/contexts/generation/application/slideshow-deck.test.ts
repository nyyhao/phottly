import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { SlideshowSlotPlan } from '@/modes/slideshow-deck/deck-document';
import { GenerationRun, type NewGenerationRun } from '../domain/run/generation-run';
import { makeBurnSlideshowDeck } from './burn-slideshow-deck';
import { makeGetSlideshowDeck } from './get-slideshow-deck';
import { fakeMedia, inMemoryRunQueries, inMemoryRuns } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const admin: Actor = { kind: 'user', userId: owner, isAdmin: true };
const member: Actor = { kind: 'user', userId: owner, isAdmin: false };
const t0 = new Date('2026-09-16T12:00:00Z');
const RUN_ID = '0190a000-0000-7000-8000-0000000000a1' as RunId;
const SLIDE_ASSET = '0190a000-0000-7000-8000-0000000000f1' as AssetId;
const SLIDE_ASSET_2 = '0190a000-0000-7000-8000-0000000000f2' as AssetId;
function slidePlan(role: SlideshowSlotPlan['role'], text: string): SlideshowSlotPlan {
  return {
    prompt: `prompt for ${text}`,
    role,
    shotKind: 'persona',
    personaVisibility: 'face',
    shotBrief: `a shot for ${text}`,
    text,
    subText: null,
    deck: {
      niche: 'custom',
      lane: 'persona_selfie',
      topic: 'testing',
      caption: 'the caption',
      hashtags: ['#test'],
      textStyle: 'pill',
      textPosition: 'center',
    },
  };
}
function newDeckRun(outputs = 2): NewGenerationRun {
  return {
    id: RUN_ID,
    ownerId: owner,
    mode: 'slideshow_deck',
    modeVersion: 1,
    surface: 'backoffice',
    subjectPersonaId: null,
    origin: 'web',
    clientRequestId: null,
    input: { niche: 'custom' },
    renderModel: 'nano-banana-2',
    requestedOutputs: outputs,
    pricing: {
      chargedCredits: 0,
      planningFeeCredits: 0,
      perOutputCredits: 0,
      chargeEntryId: null,
      allowance: null,
      teaser: false,
    },
    lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
  };
}
async function deliveredDeckRun(runs: ReturnType<typeof inMemoryRuns>, outputs = 2): Promise<GenerationRun> {
  const run = GenerationRun.create(newDeckRun(outputs), t0);
  run.start(t0);
  run.applyPlans(
    Array.from({ length: outputs }, (_, i) => ({
      title: `slide ${i}`,
      plan: slidePlan(i === 0 ? 'hook' : 'item', `line ${i}`),
    })),
    'fail_run',
    t0,
  );
  for (let i = 0; i < outputs; i += 1) {
    run.beginSlotRender(i, t0);
    run.deliverSlot(i, i === 0 ? SLIDE_ASSET : SLIDE_ASSET_2, t0);
  }
  run.finalize(t0);
  await runs.insert({} as never, run);
  return run;
}
describe('getSlideshowDeck', () => {
  it('is admin-only', async () => {
    const getDeck = makeGetSlideshowDeck({ runQueries: inMemoryRunQueries(inMemoryRuns()), media: fakeMedia() });
    await expect(getDeck(member, RUN_ID)).rejects.toMatchObject({ code: 'generation.admin_only' });
  });
  it('is not_found for a non-deck run', async () => {
    const runs = inMemoryRuns();
    await runs.insert({} as never, GenerationRun.create({ ...newDeckRun(), mode: 'posts' }, t0));
    const getDeck = makeGetSlideshowDeck({ runQueries: inMemoryRunQueries(runs), media: fakeMedia() });
    await expect(getDeck(admin, RUN_ID)).rejects.toMatchObject({ code: 'generation.run_not_found' });
  });
  it('reassembles the deck and joins slot state, urls and burned outputs', async () => {
    const runs = inMemoryRuns();
    const run = await deliveredDeckRun(runs);
    const media = fakeMedia();
    const burn = makeBurnSlideshowDeck({
      runQueries: inMemoryRunQueries(runs),
      media,
      burnText: async () => new Uint8Array([9]),
    });
    media.bytes.set(SLIDE_ASSET, new Uint8Array([1]));
    media.bytes.set(SLIDE_ASSET_2, new Uint8Array([2]));
    await burn({ actor: admin, runId: run.id });
    const getDeck = makeGetSlideshowDeck({ runQueries: inMemoryRunQueries(runs), media });
    const view = await getDeck(admin, run.id);
    expect(view.deck).toMatchObject({ niche: 'custom', lane: 'persona_selfie', textStyle: 'pill' });
    expect(view.deck?.slides.map((slide) => slide.text)).toEqual(['line 0', 'line 1']);
    expect(view.slides).toEqual([
      expect.objectContaining({
        index: 0,
        status: 'delivered',
        assetId: SLIDE_ASSET,
        role: 'hook',
        text: 'line 0',
      }),
      expect.objectContaining({
        index: 1,
        status: 'delivered',
        assetId: SLIDE_ASSET_2,
        role: 'item',
        text: 'line 1',
      }),
    ]);
    expect(view.slides[0]!.imageUrl).toBe(`https://delivery.example/${SLIDE_ASSET}`);
    const [burned0, burned1] = media.derived.map((d) => d.assetId);
    expect(view.slides[0]!.burnedAssetId).toBe(burned0);
    expect(view.slides[0]!.burnedImageUrl).toBe(`https://delivery.example/${burned0}`);
    expect(view.slides[1]!.burnedAssetId).toBe(burned1);
  });
  it('pairs a re-burn to the newest derivative and follows a slide regen onto its child run output', async () => {
    const runs = inMemoryRuns();
    const run = await deliveredDeckRun(runs, 1);
    const media = fakeMedia();
    media.bytes.set(SLIDE_ASSET, new Uint8Array([1]));
    const burn = makeBurnSlideshowDeck({
      runQueries: inMemoryRunQueries(runs),
      media,
      burnText: async () => new Uint8Array([9]),
    });
    const getDeck = makeGetSlideshowDeck({ runQueries: inMemoryRunQueries(runs), media });
    await burn({ actor: admin, runId: run.id });
    await burn({ actor: admin, runId: run.id });
    const latest = media.derived.at(-1)!.assetId;
    expect((await getDeck(admin, run.id)).slides[0]!.burnedAssetId).toBe(latest);
    const REGEN_ASSET = '0190a000-0000-7000-8000-0000000000f9' as AssetId;
    const child = GenerationRun.create(
      {
        ...newDeckRun(1),
        id: '0190a000-0000-7000-8000-0000000000b1' as RunId,
        lineage: { parentRunId: run.id, parentSlotIndex: 0, workflowRunId: null, workflowNodeId: null },
      },
      t0,
    );
    child.start(t0);
    child.applyPlans([{ title: 'slide 0', plan: slidePlan('hook', 'line 0') }], 'fail_run', t0);
    child.beginSlotRender(0, t0);
    child.deliverSlot(0, REGEN_ASSET, t0);
    child.finalize(t0);
    await runs.insert({} as never, child);
    media.bytes.set(REGEN_ASSET, new Uint8Array([3]));
    const withRegen = await getDeck(admin, run.id);
    expect(withRegen.slides[0]!.regeneration).toEqual({
      runId: child.id,
      status: 'completed',
      assetId: REGEN_ASSET,
      imageUrl: `https://delivery.example/${REGEN_ASSET}`,
    });
    expect(withRegen.slides[0]!.burnedAssetId).toBeNull();
    await burn({ actor: admin, runId: run.id });
    expect(media.derived.at(-1)!.derivedFromAssetId).toBe(REGEN_ASSET);
    expect((await getDeck(admin, run.id)).slides[0]!.burnedAssetId).toBe(media.derived.at(-1)!.assetId);
  });
});
describe('burnSlideshowDeck', () => {
  it('is admin-only', async () => {
    const burn = makeBurnSlideshowDeck({
      runQueries: inMemoryRunQueries(inMemoryRuns()),
      media: fakeMedia(),
      burnText: async () => new Uint8Array([9]),
    });
    await expect(burn({ actor: member, runId: RUN_ID })).rejects.toMatchObject({ code: 'generation.admin_only' });
  });
  it('refuses a deck that was never planned', async () => {
    const runs = inMemoryRuns();
    await runs.insert({} as never, GenerationRun.create(newDeckRun(), t0));
    const burn = makeBurnSlideshowDeck({
      runQueries: inMemoryRunQueries(runs),
      media: fakeMedia(),
      burnText: async () => new Uint8Array([9]),
    });
    await expect(burn({ actor: admin, runId: RUN_ID })).rejects.toMatchObject({
      code: 'generation.deck_not_planned',
    });
  });
  it('burns every delivered slide into run-level derivatives, honoring overrides', async () => {
    const runs = inMemoryRuns();
    const run = await deliveredDeckRun(runs);
    const media = fakeMedia();
    media.bytes.set(SLIDE_ASSET, new Uint8Array([1]));
    media.bytes.set(SLIDE_ASSET_2, new Uint8Array([2]));
    const burnCalls: {
      text: string;
      style: string;
      position: string;
    }[] = [];
    const burn = makeBurnSlideshowDeck({
      runQueries: inMemoryRunQueries(runs),
      media,
      burnText: async (_image, opts) => {
        burnCalls.push({ text: opts.text, style: opts.style, position: opts.position });
        return new Uint8Array([9]);
      },
    });
    const result = await burn({ actor: admin, runId: run.id, textStyle: 'classic_white' });
    expect(result.burnedAssetIds).toHaveLength(2);
    expect(burnCalls).toEqual([
      { text: 'line 0', style: 'classic_white', position: 'center' },
      { text: 'line 1', style: 'classic_white', position: 'center' },
    ]);
    expect(
      media.derived.map((d) => ({
        runId: d.runId,
        derivedFromAssetId: d.derivedFromAssetId,
        contentType: d.contentType,
      })),
    ).toEqual([
      { runId: run.id, derivedFromAssetId: SLIDE_ASSET, contentType: 'image/jpeg' },
      { runId: run.id, derivedFromAssetId: SLIDE_ASSET_2, contentType: 'image/jpeg' },
    ]);
  });
  it('skips undelivered slides and refuses when none delivered', async () => {
    const runs = inMemoryRuns();
    const run = GenerationRun.create(newDeckRun(2), t0);
    run.start(t0);
    run.applyPlans(
      [
        { title: 'a', plan: slidePlan('hook', 'line 0') },
        { title: 'b', plan: slidePlan('item', 'line 1') },
      ],
      'fail_run',
      t0,
    );
    run.beginSlotRender(0, t0);
    run.deliverSlot(0, SLIDE_ASSET, t0);
    run.failSlot(1, 'provider_error', t0);
    run.finalize(t0);
    await runs.insert({} as never, run);
    const media = fakeMedia();
    media.bytes.set(SLIDE_ASSET, new Uint8Array([1]));
    const burn = makeBurnSlideshowDeck({
      runQueries: inMemoryRunQueries(runs),
      media,
      burnText: async () => new Uint8Array([9]),
    });
    const result = await burn({ actor: admin, runId: run.id });
    expect(result.burnedAssetIds).toHaveLength(1);
    const emptyRuns = inMemoryRuns();
    const empty = GenerationRun.create(newDeckRun(1), t0);
    empty.start(t0);
    empty.applyPlans([{ title: 'a', plan: slidePlan('hook', 'line 0') }], 'fail_run', t0);
    empty.failSlot(0, 'provider_error', t0);
    empty.finalize(t0);
    await emptyRuns.insert({} as never, empty);
    const burnEmpty = makeBurnSlideshowDeck({
      runQueries: inMemoryRunQueries(emptyRuns),
      media: fakeMedia(),
      burnText: async () => new Uint8Array([9]),
    });
    await expect(burnEmpty({ actor: admin, runId: empty.id })).rejects.toMatchObject({
      code: 'generation.deck_nothing_delivered',
    });
  });
});
