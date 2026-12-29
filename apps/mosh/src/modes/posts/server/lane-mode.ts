import type { PostsInput } from '../definition';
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
export const postsLaneMode = defineLaneMode<PostsInput>({
  key: 'posts',
  planningRequest({ input, references, outputs }) {
    return planPortraits(
      outputs,
      portraitReferences(references),
      compactPrompt([
        'Plan a photoshoot based on the submitted images. Describe light, composition and a natural pose for each frame.',
        portraitDirections(references),
      ]),
      input.prompt,
    );
  },
  normalizeScenes: normalizeBasicScenes,
  renderPrompt({ references, scene }) {
    return compactPrompt([portraitDirections(references), scene.prompt]);
  },
  renderReferences: ({ references }) => portraitReferences(references),
});
