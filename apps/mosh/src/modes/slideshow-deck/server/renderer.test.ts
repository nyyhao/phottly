import { describe, expect, it } from 'vitest';
import type { PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import type { RunReferences } from '@/server/contexts/generation/application/ports';
import type { ImageModelKey } from '@/server/contexts/generation/domain/models/model-keys';
import { GenerationRun, type GenerationRunState } from '@/server/contexts/generation/domain/run/generation-run';
import type {
  ImageModel,
  ProviderRenderResult,
} from '@/server/contexts/generation/infrastructure/providers/contracts';
import type { SlideshowSlotPlan } from './planner';
import { createSlideshowDeckRenderer } from './renderer';
const references: RunReferences = {
  subject: { anchorUrl: 'https://ref.example/avatar', angleUrls: [] },
  assets: {},
  personas: {},
  anchorUrl: null,
};
function personaPlan(): SlideshowSlotPlan {
  return {
    prompt: 'a forensic caption',
    role: 'hook',
    shotKind: 'persona',
    personaVisibility: 'face',
    shotBrief: 'a scene',
    text: 'the hook line',
    subText: null,
    deck: {
      niche: 'custom',
      lane: 'persona_selfie',
      topic: 't',
      caption: 'c',
      hashtags: ['#a', '#b', '#c'],
      textStyle: 'pill',
      textPosition: 'upper_third',
    },
  };
}
function brollPlan(): SlideshowSlotPlan {
  return { ...personaPlan(), shotKind: 'broll', personaVisibility: 'none', prompt: 'a b-roll paragraph' };
}
function runWithSlot(plan: SlideshowSlotPlan): {
  run: GenerationRunState;
  slot: GenerationRunState['slots'][number];
} {
  const instance = GenerationRun.create(
    {
      id: '0190a000-0000-7000-8000-0000000000a1' as RunId,
      ownerId: '11111111-1111-4111-8111-111111111111' as UserId,
      mode: 'slideshow_deck',
      modeVersion: 1,
      surface: 'backoffice',
      subjectPersonaId: '0190a000-0000-7000-8000-0000000000b1' as PersonaId,
      origin: 'admin',
      clientRequestId: null,
      input: { niche: 'custom' },
      renderModel: 'nano-banana-2',
      requestedOutputs: 1,
      pricing: {
        chargedCredits: 0,
        planningFeeCredits: 0,
        perOutputCredits: 0,
        chargeEntryId: null,
        allowance: null,
        teaser: false,
      },
      lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
    },
    new Date('2026-09-16T12:00:00Z'),
  );
  instance.start(new Date('2026-09-16T12:00:01Z'));
  instance.applyPlans([{ title: 'Slide 1 (hook)', plan }], 'fail_run', new Date('2026-09-16T12:00:02Z'));
  const state = instance.toState();
  return { run: state, slot: state.slots[0]! };
}
const task = { provider: 'kie' as const, taskId: 't-1', isFallback: false };
function render(
  plan: SlideshowSlotPlan,
  result: ProviderRenderResult,
  download: (url: string) => Promise<{
    bytes: Uint8Array;
    contentType: string;
  }> = async () => ({
    bytes: new Uint8Array([1]),
    contentType: 'image/jpeg',
  }),
) {
  const model: ImageModel = { key: 'nano-banana-2', render: async () => result };
  const renderer = createSlideshowDeckRenderer({
    imageModels: new Proxy({}, { get: () => model }) as Record<ImageModelKey, ImageModel>,
    download,
    isFinalDownloadFailure: (error) => error instanceof Error && error.message === 'final',
  });
  const { run, slot } = runWithSlot(plan);
  return renderer.render({
    run,
    slot,
    model: 'nano-banana-2',
    references,
    resume: null,
    onSubmitted: async () => {},
  });
}
describe('slideshow deck renderer', () => {
  it('delivers the downloaded output for a persona slide', async () => {
    await expect(
      render(personaPlan(), { kind: 'output', url: 'https://out.example/1.jpg', task }),
    ).resolves.toEqual({
      kind: 'delivered',
      content: { bytes: new Uint8Array([1]), contentType: 'image/jpeg' },
    });
  });
  it('delivers the downloaded output for a b-roll slide', async () => {
    await expect(render(brollPlan(), { kind: 'output', url: 'https://out.example/1.jpg', task })).resolves.toEqual(
      {
        kind: 'delivered',
        content: { bytes: new Uint8Array([1]), contentType: 'image/jpeg' },
      },
    );
  });
  it('maps a provider refusal to a refused result', async () => {
    await expect(render(personaPlan(), { kind: 'refused', task })).resolves.toEqual({ kind: 'refused' });
  });
  it('maps a final provider failure to a failed result', async () => {
    await expect(render(personaPlan(), { kind: 'failed', detail: 'boom', task })).resolves.toEqual({
      kind: 'failed',
      failureCode: 'provider_error',
    });
  });
  it('fails the slot when the slot has no plan (a shortfall skip)', async () => {
    const model: ImageModel = { key: 'nano-banana-2', render: async () => ({ kind: 'refused', task }) };
    const renderer = createSlideshowDeckRenderer({
      imageModels: new Proxy({}, { get: () => model }) as Record<ImageModelKey, ImageModel>,
      download: async () => ({ bytes: new Uint8Array(), contentType: 'image/jpeg' }),
      isFinalDownloadFailure: () => false,
    });
    const { run, slot } = runWithSlot(personaPlan());
    await expect(
      renderer.render({
        run,
        slot: { ...slot, plan: null },
        model: 'nano-banana-2',
        references,
        resume: null,
        onSubmitted: async () => {},
      }),
    ).resolves.toEqual({ kind: 'failed', failureCode: 'planning_failed' });
  });
  it('fails the slot on a final download failure, but lets a retryable one propagate', async () => {
    const output: ProviderRenderResult = { kind: 'output', url: 'https://out.example/1.jpg', task };
    await expect(
      render(personaPlan(), output, async () => {
        throw new Error('final');
      }),
    ).resolves.toEqual({ kind: 'failed', failureCode: 'provider_error' });
    await expect(
      render(personaPlan(), output, async () => {
        throw new AppError('unavailable', 'providers.download.network_error', 'later');
      }),
    ).rejects.toMatchObject({ kind: 'unavailable' });
  });
  it('refuses a persona slide when the run picked a video model', async () => {
    const model: ImageModel = { key: 'nano-banana-2', render: async () => ({ kind: 'refused', task }) };
    const renderer = createSlideshowDeckRenderer({
      imageModels: new Proxy({}, { get: () => model }) as Record<ImageModelKey, ImageModel>,
      download: async () => ({ bytes: new Uint8Array(), contentType: 'image/jpeg' }),
      isFinalDownloadFailure: () => false,
    });
    const { run, slot } = runWithSlot(personaPlan());
    await expect(
      renderer.render({
        run,
        slot,
        model: 'kling-3-0-video',
        references,
        resume: null,
        onSubmitted: async () => {},
      }),
    ).rejects.toMatchObject({ code: 'generation.slideshow_deck_model_not_image' });
  });
  it('always renders a b-roll slide with gpt-image-2, regardless of the run-chosen model', async () => {
    const captured: string[] = [];
    const modelFor = (key: string): ImageModel => ({
      key: key as ImageModelKey,
      render: async () => {
        captured.push(key);
        return { kind: 'output', url: 'https://out.example/1.jpg', task };
      },
    });
    const imageModels = new Proxy({}, { get: (_target, key: string) => modelFor(key) }) as Record<
      ImageModelKey,
      ImageModel
    >;
    const renderer = createSlideshowDeckRenderer({
      imageModels,
      download: async () => ({ bytes: new Uint8Array([1]), contentType: 'image/jpeg' }),
      isFinalDownloadFailure: () => false,
    });
    const { run, slot } = runWithSlot(brollPlan());
    await renderer.render({
      run,
      slot,
      model: 'seedream-5-pro',
      references,
      resume: null,
      onSubmitted: async () => {},
    });
    expect(captured).toEqual(['gpt-image-2']);
  });
});
