import { AppError } from '@/server/kernel/domain/errors';
import type { ModeRenderer, RenderResult } from '../../../application/ports';
import { IMAGE_MODEL_KEYS, type ImageModelKey } from '../../../domain/models/model-keys';
import type { StartableModeDefinition } from '../../../domain/modes/mode-definition';
import type { ModeInput } from '../../../domain/run/generation-run';
import type { ImageModel } from '../../providers/contracts';
import type { DownloadedOutput } from '../../providers/output-download';
import type { LaneMode, LaneRenderContext } from './lane-mode';
export const LANE_ASPECT_RATIO = '9:16';
export type LaneRendererDeps = {
  readonly imageModels: Readonly<Record<ImageModelKey, ImageModel>>;
  readonly download: (url: string) => Promise<DownloadedOutput>;
  readonly isFinalDownloadFailure: (error: unknown) => boolean;
};
export function createLaneRenderer<Input extends ModeInput>(
  definition: StartableModeDefinition<Input>,
  mode: LaneMode<Input>,
  deps: LaneRendererDeps,
): ModeRenderer {
  return {
    async render({ run, slot, model, references, resume, onSubmitted }): Promise<RenderResult> {
      const prompt = typeof slot.plan?.prompt === 'string' ? slot.plan.prompt : null;
      if (!prompt) return { kind: 'failed', failureCode: 'planning_failed' };
      if (!isImageModel(model)) {
        throw new AppError(
          'internal',
          'generation.lane_model_not_image',
          `Lane mode ${mode.key} cannot render with ${model}.`,
        );
      }
      const input = definition.input.schema.parse(run.input);
      const spec = definition.pricing.renderSpec(input);
      if (spec.kind !== 'image') {
        throw new AppError(
          'internal',
          'generation.lane_spec_not_image',
          `Lane mode ${mode.key} priced a non-image output.`,
        );
      }
      const context: LaneRenderContext<Input> = {
        run,
        input,
        references,
        outputs: run.slots.length,
        seed: run.id,
        slotIndex: slot.index,
        scene: { title: slot.title ?? `Frame ${slot.index + 1}`, prompt },
      };
      const result = await deps.imageModels[model].render(
        {
          prompt: mode.renderPrompt(context),
          referenceUrls: mode.renderReferences(context),
          aspectRatio: LANE_ASPECT_RATIO,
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
function isImageModel(model: string): model is ImageModelKey {
  return (IMAGE_MODEL_KEYS as readonly string[]).includes(model);
}
