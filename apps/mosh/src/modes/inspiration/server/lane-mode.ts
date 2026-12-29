import { AppError } from '@/server/kernel/domain/errors';
import type { RunReferences } from '@/server/contexts/generation/application/ports';
import type { InspirationInput } from '../definition';
import {
  COMMON_RENDER_AVOIDANCE,
  IDENTITY_ANGLE_CLAUSE,
  IDENTITY_DETAIL_CLAUSE,
  compactPrompt,
} from '@/server/contexts/generation/infrastructure/modes/lane/prompt-blocks';
import { defineLaneMode, type LaneMode } from '@/server/contexts/generation/infrastructure/modes/lane/lane-mode';
import {
  assetUrl,
  hasIdentityAngles,
  subjectAnchorUrl,
  withIdentityAngles,
} from '@/server/contexts/generation/infrastructure/modes/lane/reference-order';
import { runInspirationPipeline } from './vision-pipeline';
const IDENTITY_LOCK_CLAUSE =
  'The subject of the photograph is the person in the first attached reference image. ' +
  'Reproduce their face, hair, body shape, proportions and skin exactly as shown in the ' +
  'reference - never slim, reshape, age, or beautify them. The JSON deliberately does not ' +
  'describe the person: every detail of the person comes from the reference images, and ' +
  "the outfit described in the JSON is worn fitted naturally to this subject's physique.";
const STYLE_ONLY_CLAUSE =
  'The LAST attached reference image is a composition and style reference ONLY - match its ' +
  'framing, light and mood, but do not transfer the person, face, body, physique, or any ' +
  'identity trait from it.';
export function buildInspirationRenderPrompt(
  scenePrompt: string,
  options: {
    angleClause: string | null;
    styleOnly: boolean;
  },
): string {
  return compactPrompt([
    'Recreate the photograph specified by this JSON exactly:',
    scenePrompt,
    IDENTITY_LOCK_CLAUSE,
    IDENTITY_DETAIL_CLAUSE,
    options.angleClause,
    options.styleOnly ? STYLE_ONLY_CLAUSE : null,
    COMMON_RENDER_AVOIDANCE,
    'Output aspect ratio: 9:16.',
  ]);
}
function identityReferenceUrl(references: RunReferences): string {
  return assetUrl(references, 'baseImageAssetId') ?? subjectAnchorUrl(references);
}
export const inspirationLaneMode: LaneMode<InspirationInput> = defineLaneMode({
  key: 'inspiration',
  async customPlan(context, deps) {
    const inspoUrl = assetUrl(context.references, 'inspirationAssetId');
    if (!inspoUrl) {
      throw new AppError(
        'internal',
        'generation.lane_reference_missing',
        'Inspiration run has no inspiration photo reference.',
      );
    }
    return runInspirationPipeline(deps.textModels.gemini, inspoUrl, context.outputs);
  },
  renderPrompt(context) {
    const angleClause = hasIdentityAngles(context.references) ? IDENTITY_ANGLE_CLAUSE : null;
    return buildInspirationRenderPrompt(context.scene.prompt, {
      angleClause,
      styleOnly: context.input.lane === 'b',
    });
  },
  renderReferences(context) {
    const base = withIdentityAngles(context.references, [identityReferenceUrl(context.references)]);
    if (context.input.lane !== 'b') return base;
    const inspoUrl = assetUrl(context.references, 'inspirationAssetId');
    return inspoUrl ? [...base, inspoUrl] : base;
  },
});
