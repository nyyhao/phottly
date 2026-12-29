import type { SelfiesInput } from '../definition';
import { defineLaneMode } from '@/server/contexts/generation/infrastructure/modes/lane/lane-mode';
import {
  compactPrompt,
  normalizeBasicScenes,
} from '@/server/contexts/generation/infrastructure/modes/lane/prompt-blocks';
import {
  planPortraits,
  portraitDirections,
  portraitReferences,
} from '@/server/contexts/generation/infrastructure/modes/lane/portrait';
export const selfiesLaneMode = defineLaneMode<SelfiesInput>({
  key: 'selfies',
  planningRequest({ input, references, outputs }) {
    return planPortraits(
      outputs,
      portraitReferences(references),
      compactPrompt([
        'Plan a series of handheld self-portraits. Keep the camera within reach and use plausible front-camera framing.',
        input.style === 'casual'
          ? 'Use relaxed expressions and available light.'
          : 'Use deliberate framing and balanced light.',
        portraitDirections(references),
      ]),
      input.prompt,
    );
  },
  normalizeScenes: normalizeBasicScenes,
  renderPrompt({ references, scene }) {
    return compactPrompt([portraitDirections(references), 'Handheld front camera selfie.', scene.prompt]);
  },
  renderReferences: ({ references }) => portraitReferences(references),
});
