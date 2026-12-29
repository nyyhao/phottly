import { AppError } from '@/server/kernel/domain/errors';
import type { ModeRenderer, RenderResult } from '@/server/contexts/generation/application/ports';
import { definition as createImage } from '../definition';
import type { ImageModelKey } from '@/server/contexts/generation/domain/models/model-keys';
import type { ImageModel } from '@/server/contexts/generation/infrastructure/providers/contracts';
import type { DownloadedOutput } from '@/server/contexts/generation/infrastructure/providers/output-download';
import { isImageModel } from '@/server/contexts/generation/infrastructure/modes/shared/model-guards';
export type CreateImageRendererDeps = {
  readonly imageModels: Readonly<Record<ImageModelKey, ImageModel>>;
  readonly download: (url: string) => Promise<DownloadedOutput>;
  readonly isFinalDownloadFailure: (error: unknown) => boolean;
};
export function createCreateImageRenderer(deps: CreateImageRendererDeps): ModeRenderer {
  return {
    async render({ run, model, references, resume, onSubmitted }): Promise<RenderResult> {
      const input = createImage.input.schema.parse(run.input);
      if (!isImageModel(model)) {
        throw new AppError(
          'internal',
          'generation.create_image_model_not_image',
          `Create image cannot render with ${model}.`,
        );
      }
      const spec = createImage.pricing.renderSpec(input);
      if (spec.kind !== 'image') {
        throw new AppError(
          'internal',
          'generation.create_image_spec_not_image',
          'Create image priced a non-image output.',
        );
      }
      const result = await deps.imageModels[model].render(
        {
          prompt: input.prompt,
          referenceUrls: references.assets.referenceAssetIds ?? [],
          aspectRatio: input.aspectRatio,
          resolution: spec.resolution,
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
