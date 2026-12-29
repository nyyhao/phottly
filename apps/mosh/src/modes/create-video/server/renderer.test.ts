import { describe, expect, it } from 'vitest';
import type { LedgerEntryId, RunId, UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import type { RunReferences } from '@/server/contexts/generation/application/ports';
import type { VideoModelKey } from '@/server/contexts/generation/domain/models/model-keys';
import { GenerationRun, type GenerationRunState } from '@/server/contexts/generation/domain/run/generation-run';
import type {
  ProviderRenderResult,
  VideoModel,
} from '@/server/contexts/generation/infrastructure/providers/contracts';
import { createCreateVideoRenderer } from './renderer';
const references: RunReferences = { subject: null, assets: {}, personas: {}, anchorUrl: null };
function runState(): GenerationRunState {
  const run = GenerationRun.create(
    {
      id: '0190a000-0000-7000-8000-0000000000a1' as RunId,
      ownerId: '11111111-1111-4111-8111-111111111111' as UserId,
      mode: 'create_video',
      modeVersion: 1,
      surface: 'create',
      subjectPersonaId: null,
      origin: 'web',
      clientRequestId: null,
      input: { prompt: 'a paper boat in a gutter', aspectRatio: '16:9', quality: 'std', durationSeconds: 6 },
      renderModel: 'kling-3-0-video',
      requestedOutputs: 1,
      pricing: {
        chargedCredits: 100,
        planningFeeCredits: 0,
        perOutputCredits: 100,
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
    contentType: 'video/mp4',
  }),
) {
  const model: VideoModel = { key: 'kling-3-0-video', render: async () => result };
  const renderer = createCreateVideoRenderer({
    videoModels: new Proxy({}, { get: () => model }) as Record<VideoModelKey, VideoModel>,
    download,
    isFinalDownloadFailure: (error) => error instanceof Error && error.message === 'final',
  });
  const state = runState();
  return renderer.render({
    run: state,
    slot: state.slots[0]!,
    model: 'kling-3-0-video',
    references,
    resume: null,
    onSubmitted: async () => {},
  });
}
describe('create video renderer', () => {
  it('delivers the downloaded output on a successful render', async () => {
    await expect(render({ kind: 'output', url: 'https://out.example/1.mp4', task })).resolves.toEqual({
      kind: 'delivered',
      content: { bytes: new Uint8Array([1]), contentType: 'video/mp4' },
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
    const output: ProviderRenderResult = { kind: 'output', url: 'https://out.example/1.mp4', task };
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
  it('refuses to render with a model that is not a video model', async () => {
    const model: VideoModel = { key: 'kling-3-0-video', render: async () => ({ kind: 'refused', task }) };
    const renderer = createCreateVideoRenderer({
      videoModels: new Proxy({}, { get: () => model }) as Record<VideoModelKey, VideoModel>,
      download: async () => ({ bytes: new Uint8Array(), contentType: 'video/mp4' }),
      isFinalDownloadFailure: () => false,
    });
    const state = runState();
    await expect(
      renderer.render({
        run: state,
        slot: state.slots[0]!,
        model: 'nano-banana-2',
        references,
        resume: null,
        onSubmitted: async () => {},
      }),
    ).rejects.toMatchObject({ code: 'generation.create_video_model_not_video' });
  });
});
