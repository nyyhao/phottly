import type { ModePlanner } from '@/server/contexts/generation/application/ports';
import type { StartableModeDefinition } from '@/server/contexts/generation/domain/modes/mode-definition';
import type { ImageToJsonInput } from '../definition';
import { runJsonStage } from '@/server/contexts/generation/infrastructure/modes/lane/json-stage';
import type { ModeAdapterDeps } from '@/server/contexts/generation/infrastructure/modes/mode-adapter-deps';
import { imagePromptDocumentSchema, type ImagePromptDocument } from '../document';
import { IMAGE_TO_JSON_SYSTEM_PROMPTS, imageToJsonUserPrompt } from './prompt';
const PLANNER_TEMPERATURE = 0.4;
const PLANNER_RETRY_TEMPERATURE = 0.2;
const TITLE_MAX_LENGTH = 80;
function titleFor(document: ImagePromptDocument): string {
  const subject = document.prompt_components.subject.trim();
  return subject.length > TITLE_MAX_LENGTH ? `${subject.slice(0, TITLE_MAX_LENGTH - 1).trimEnd()}…` : subject;
}
export function createImageToJsonPlanner(
  definition: StartableModeDefinition<ImageToJsonInput>,
  deps: Pick<ModeAdapterDeps, 'textModels'>,
): ModePlanner {
  return {
    async plan({ run, references }) {
      const input = definition.input.schema.parse(run.input);
      const document = await runJsonStage(deps.textModels.gemini, {
        system: IMAGE_TO_JSON_SYSTEM_PROMPTS[input.style],
        prompt: imageToJsonUserPrompt(input.instructions),
        imageUrls: references.assets.referenceAssetId,
        temperature: PLANNER_TEMPERATURE,
        retryTemperature: PLANNER_RETRY_TEMPERATURE,
        name: 'image_to_json.planner',
        parse: (json) => imagePromptDocumentSchema.parse(json),
      });
      return [
        {
          title: titleFor(document),
          plan: { document, prompt: document.full_prompt_string },
        },
      ];
    },
  };
}
