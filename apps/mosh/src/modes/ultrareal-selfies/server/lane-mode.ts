import type { UltrarealSelfiesInput } from '../definition';
import { defineLaneMode } from '@/server/contexts/generation/infrastructure/modes/lane/lane-mode';
import { normalizeBasicScenes } from '@/server/contexts/generation/infrastructure/modes/lane/prompt-blocks';
import {
  planPortraits,
  portraitDirections,
  portraitReferences,
} from '@/server/contexts/generation/infrastructure/modes/lane/portrait';
export const ultrarealSelfiesLaneMode = defineLaneMode<UltrarealSelfiesInput>({
  key: 'ultrareal_selfies',
  planningRequest({ input, references, outputs }) {
    const lighting =
      input.lighting === 'mix'
        ? 'alternate between bright and low light'
        : input.lighting === 'bright'
          ? 'use bright daylight'
          : 'use low ambient light';
    return planPortraits(
      outputs,
      portraitReferences(references),
      `Create natural self-portraits that retain the look and texture of the original photograph. For lighting, ${lighting}. ${portraitDirections(references)}`,
    );
  },
  normalizeScenes: normalizeBasicScenes,
  renderPrompt: ({ scene }) => scene.prompt,
  renderReferences: ({ references }) => portraitReferences(references),
});
