import { AppError } from '@/server/kernel/domain/errors';
import type { ModeRenderer, RenderResult } from '@/server/contexts/generation/application/ports';
import { definition as createVideo } from '../definition';
import type { VideoModelKey } from '@/server/contexts/generation/domain/models/model-keys';
import type { VideoModel } from '@/server/contexts/generation/infrastructure/providers/contracts';
import type { DownloadedOutput } from '@/server/contexts/generation/infrastructure/providers/output-download';
import { isVideoModel } from '@/server/contexts/generation/infrastructure/modes/shared/model-guards';
import { assetUrl } from '@/server/contexts/generation/infrastructure/modes/lane/reference-order';
export type CreateVideoRendererDeps = {
  readonly videoModels: Readonly<Record<VideoModelKey, VideoModel>>;
  readonly download: (url: string) => Promise<DownloadedOutput>;
  readonly isFinalDownloadFailure: (error: unknown) => boolean;
};
export function createCreateVideoRenderer(deps: CreateVideoRendererDeps): ModeRenderer {
  return {
    async render({ run, model, references, resume, onSubmitted }): Promise<RenderResult> {
      const input = createVideo.input.schema.parse(run.input);
      if (!isVideoModel(model)) {
        throw new AppError(
          'internal',
          'generation.create_video_model_not_video',
          `Create video cannot render with ${model}.`,
        );
      }
      const result = await deps.videoModels[model].render(
        {
          prompt: input.prompt,
          startFrameUrl: assetUrl(references, 'startFrameAssetId'),
          aspectRatio: input.aspectRatio,
          quality: input.quality,
          durationSeconds: input.durationSeconds,
        },
        { resume, onSubmitted },
      );
      if (result.kind === 'refused') return { kind: 'refused' };
      if (result.kind === 'failed') return { kind: 'failed', failureCode: 'provider_error' };
      try {
        return { kind: 'delivered', content: await deps.download(result.url) };
      } catch (error) {
        if (deps.isFinalDownloadFailure(error)) return { kind: 'failed', failureCode: 'provider_error' };
        throw error;
      }
    },
  };
}
