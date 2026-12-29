import { AppError } from '@/server/kernel/domain/errors';
import type { ModeRenderer, RenderResult } from '@/server/contexts/generation/application/ports';
import { definition as video } from '../definition';
import type { VideoModelKey } from '@/server/contexts/generation/domain/models/model-keys';
import type { VideoModel } from '@/server/contexts/generation/infrastructure/providers/contracts';
import type { DownloadedOutput } from '@/server/contexts/generation/infrastructure/providers/output-download';
import { isVideoModel } from '@/server/contexts/generation/infrastructure/modes/shared/model-guards';
import {
  assetUrl,
  subjectAnchorUrl,
} from '@/server/contexts/generation/infrastructure/modes/lane/reference-order';
const VIDEO_ASPECT_RATIO = '9:16';
export type VideoRendererDeps = {
  readonly videoModels: Readonly<Record<VideoModelKey, VideoModel>>;
  readonly download: (url: string) => Promise<DownloadedOutput>;
  readonly isFinalDownloadFailure: (error: unknown) => boolean;
};
export function createVideoRenderer(deps: VideoRendererDeps): ModeRenderer {
  return {
    async render({ run, model, references, resume, onSubmitted }): Promise<RenderResult> {
      const input = video.input.schema.parse(run.input);
      if (!isVideoModel(model)) {
        throw new AppError(
          'internal',
          'generation.video_model_not_video',
          `Video mode cannot render with ${model}.`,
        );
      }
      const startFrameUrl = assetUrl(references, 'startFrameAssetId') ?? subjectAnchorUrl(references);
      const result = await deps.videoModels[model].render(
        {
          prompt: input.prompt,
          startFrameUrl,
          aspectRatio: VIDEO_ASPECT_RATIO,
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
