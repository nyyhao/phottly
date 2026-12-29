import type { UltrarealRemixInput } from '../definition';
import type { RunReferences } from '@/server/contexts/generation/application/ports';
import { defineLaneMode } from '@/server/contexts/generation/infrastructure/modes/lane/lane-mode';
import {
  assetUrl,
  subjectAnchorUrl,
} from '@/server/contexts/generation/infrastructure/modes/lane/reference-order';
import {
  normalizeBasicScenes,
  compactPrompt,
} from '@/server/contexts/generation/infrastructure/modes/lane/prompt-blocks';
import { planPortraits } from '@/server/contexts/generation/infrastructure/modes/lane/portrait';
const source = (refs: RunReferences) =>
  assetUrl(refs, 'sourceAssetId') ?? assetUrl(refs, 'baseImageAssetId') ?? subjectAnchorUrl(refs);
export const ultrarealRemixLaneMode = defineLaneMode<UltrarealRemixInput>({
  key: 'ultrareal_remix',
  planningRequest({ references, outputs }) {
    return planPortraits(
      outputs,
      [source(references)],
      'Use the submitted photograph as the source for fresh variations. Keep the subject, environment and visual style recognizable. Vary the point of view, crop and small details of the action.',
    );
  },
  normalizeScenes: normalizeBasicScenes,
  renderPrompt: ({ scene }) =>
    compactPrompt(['Recompose the source photograph with the same subject and surroundings.', scene.prompt]),
  renderReferences: ({ references }) => [source(references)],
});
