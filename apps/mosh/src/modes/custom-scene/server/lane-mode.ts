import type { CustomSceneInput } from '../definition';
import { defineLaneMode, type LaneMode } from '@/server/contexts/generation/infrastructure/modes/lane/lane-mode';
import {
  compactPrompt,
  IDENTITY_ANGLE_CLAUSE,
  IDENTITY_DETAIL_CLAUSE,
} from '@/server/contexts/generation/infrastructure/modes/lane/prompt-blocks';
import {
  hasIdentityAngles,
  subjectAnchorUrl,
  withIdentityAngles,
} from '@/server/contexts/generation/infrastructure/modes/lane/reference-order';
const CUSTOM_PHOTO_STYLE_PROMPT = [
  'Photorealistic',
  'Slightly imperfect off-center composition.',
  'Slightly Visible grain ISO 400-800 in shadows and low-light areas.',
  'Minor chromatic aberration at frame edges.',
  'Natural lens flare from any visible light source.',
  'Slight JPEG compression softness.',
].join(' ');
export const customSceneLaneMode: LaneMode<CustomSceneInput> = defineLaneMode({
  key: 'custom_scene',
  staticScenes(context) {
    return Array.from({ length: context.outputs }, (_, index) => ({
      title: `Custom ${index + 1}`,
      prompt: context.input.prompt,
    }));
  },
  renderPrompt(context) {
    return compactPrompt([
      context.scene.prompt,
      CUSTOM_PHOTO_STYLE_PROMPT,
      'Use the attached avatar reference as the identity source. Preserve the same person, face, and character consistency.',
      IDENTITY_DETAIL_CLAUSE,
      hasIdentityAngles(context.references) ? IDENTITY_ANGLE_CLAUSE : null,
      'Create a vertical 9:16 image.',
    ]);
  },
  renderReferences(context) {
    return withIdentityAngles(context.references, [subjectAnchorUrl(context.references)]);
  },
});
