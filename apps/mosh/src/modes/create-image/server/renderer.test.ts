import { describe, expect, it } from 'vitest';
import type { LedgerEntryId, RunId, UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import type { RunReferences } from '@/server/contexts/generation/application/ports';
import type { ImageModelKey } from '@/server/contexts/generation/domain/models/model-keys';
import { GenerationRun, type GenerationRunState } from '@/server/contexts/generation/domain/run/generation-run';
import type {
  ImageModel,
  ProviderRenderResult,
} from '@/server/contexts/generation/infrastructure/providers/contracts';
import { createCreateImageRenderer } from './renderer';
const references: RunReferences = {
  subject: null,
  assets: { referenceAssetIds: [] },
  personas: {},
  anchorUrl: null,
};
function runState(): GenerationRunState {
  const run = GenerationRun.create(
    {
      id: '0190a000-0000-7000-8000-0000000000a1' as RunId,
      ownerId: '11111111-1111-4111-8111-111111111111' as UserId,
      mode: 'create_image',
      modeVersion: 1,
      surface: 'create',
      subjectPersonaId: null,
      origin: 'web',
      clientRequestId: null,
      input: { prompt: 'a red bicycle', aspectRatio: '1:1', referenceAssetIds: [] },
      renderModel: 'nano-banana-2',
      requestedOutputs: 1,
      pricing: {
        chargedCredits: 50,
        planningFeeCredits: 0,
        perOutputCredits: 50,
        chargeEntryId: '0190a000-0000-7000-8000-0000000000c1' as LedgerEntryId,
        allowance: null,
        teaser: false,
      },
      lineage: { parentRunId: null, parentSlotIndex: null, workflowRunId: null, workflowNodeId: null },
    },
    new Date('2026-09-16T12:00:00Z'),
  );
  run.start(new Date('2026-09-16T12:00:01Z'));
  return run.toState();
}
const task = { provider: 'kie' as const, taskId: 't-1', isFallback: false };
function render(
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
  const renderer = createCreateImageRenderer({
    imageModels: new Proxy({}, { get: () => model }) as Record<ImageModelKey, ImageModel>,
    download,
    isFinalDownloadFailure: (error) => error instanceof Error && error.message === 'final',
  });
  const state = runState();
  return renderer.render({
    run: state,
    slot: state.slots[0]!,
    model: 'nano-banana-2',
    references,
    resume: null,
    onSubmitted: async () => {},
  });
}
describe('create image renderer', () => {
  it('delivers the downloaded output on a successful render', async () => {
    await expect(render({ kind: 'output', url: 'https://out.example/1.jpg', task })).resolves.toEqual({
      kind: 'delivered',
      content: { bytes: new Uint8Array([1]), contentType: 'image/jpeg' },
    });
  });
  it('maps a provider refusal to a refused result', async () => {
    await expect(render({ kind: 'refused', task })).resolves.toEqual({ kind: 'refused' });
  });
  it('maps a final provider failure to a failed result', async () => {
    await expect(render({ kind: 'failed', detail: 'boom', task })).resolves.toEqual({
      kind: 'failed',
      failureCode: 'provider_error',
    });
  });
  it('fails the slot on a final download failure, but lets a retryable one propagate', async () => {
    const output: ProviderRenderResult = { kind: 'output', url: 'https://out.example/1.jpg', task };
    await expect(
      render(output, async () => {
        throw new Error('final');
      }),
    ).resolves.toEqual({ kind: 'failed', failureCode: 'provider_error' });
    await expect(
      render(output, async () => {
        throw new AppError('unavailable', 'providers.download.network_error', 'later');
      }),
    ).rejects.toMatchObject({ kind: 'unavailable' });
  });
  it('refuses to render with a model that is not an image model', async () => {
    const model: ImageModel = { key: 'nano-banana-2', render: async () => ({ kind: 'refused', task }) };
    const renderer = createCreateImageRenderer({
      imageModels: new Proxy({}, { get: () => model }) as Record<ImageModelKey, ImageModel>,
      download: async () => ({ bytes: new Uint8Array(), contentType: 'image/jpeg' }),
      isFinalDownloadFailure: () => false,
    });
    const state = runState();
    await expect(
      renderer.render({
        run: state,
        slot: state.slots[0]!,
        model: 'kling-3-0-video',
        references,
        resume: null,
        onSubmitted: async () => {},
      }),
    ).rejects.toMatchObject({ code: 'generation.create_image_model_not_image' });
  });
});
