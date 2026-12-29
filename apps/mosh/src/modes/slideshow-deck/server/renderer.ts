import { AppError } from '@/server/kernel/domain/errors';
import type { ModeRenderer, RenderResult } from '@/server/contexts/generation/application/ports';
import { definition as slideshowDeck } from '../definition';
import type { ImageModelKey } from '@/server/contexts/generation/domain/models/model-keys';
import type { ImageModel } from '@/server/contexts/generation/infrastructure/providers/contracts';
import type { DownloadedOutput } from '@/server/contexts/generation/infrastructure/providers/output-download';
import { subjectAnchorUrl } from '@/server/contexts/generation/infrastructure/modes/lane/reference-order';
import { isImageModel } from '@/server/contexts/generation/infrastructure/modes/shared/model-guards';
import type { SlideshowSlotPlan } from './planner';
const RENDER_ASPECT_RATIO = '9:16';
const BROLL_MODEL: ImageModelKey = 'gpt-image-2';
export type SlideshowDeckRendererDeps = {
  readonly imageModels: Readonly<Record<ImageModelKey, ImageModel>>;
  readonly download: (url: string) => Promise<DownloadedOutput>;
  readonly isFinalDownloadFailure: (error: unknown) => boolean;
};
export function createSlideshowDeckRenderer(deps: SlideshowDeckRendererDeps): ModeRenderer {
  return {
    async render({ run, slot, model, references, resume, onSubmitted }): Promise<RenderResult> {
      const plan = slot.plan as Partial<SlideshowSlotPlan> | null;
      if (!plan || typeof plan.prompt !== 'string') return { kind: 'failed', failureCode: 'planning_failed' };
      const isPersona = plan.shotKind === 'persona';
      let renderModel: ImageModelKey;
      if (isPersona) {
        if (!isImageModel(model)) {
          throw new AppError(
            'internal',
            'generation.slideshow_deck_model_not_image',
            `Slideshow deck cannot render with ${model}.`,
          );
        }
        renderModel = model;
      } else {
        renderModel = BROLL_MODEL;
      }
      const spec = slideshowDeck.pricing.renderSpec(slideshowDeck.input.schema.parse(run.input));
      if (spec.kind !== 'image') {
        throw new AppError(
          'internal',
          'generation.slideshow_deck_spec_not_image',
          'Slideshow deck priced a non-image output.',
        );
      }
      const referenceUrls = isPersona ? [subjectAnchorUrl(references)] : [];
      const result = await deps.imageModels[renderModel].render(
        { prompt: plan.prompt, referenceUrls, aspectRatio: RENDER_ASPECT_RATIO, resolution: spec.resolution },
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
