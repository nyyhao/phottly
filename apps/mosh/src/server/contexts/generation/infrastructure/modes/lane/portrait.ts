import type { RunReferences } from '../../../application/ports';
import {
  assetUrl,
  partnerAnchorUrl,
  subjectAnchorUrl,
  withIdentityAngles,
  withPartnerReference,
} from './reference-order';
import { compactPrompt, GEMINI_IMAGE_SYSTEM_PROMPT, PARTNER_CLAUSE, scenePlanningContract } from './prompt-blocks';
import type { LanePlanningRequest } from './lane-mode';

export function portraitReferences(references: RunReferences) {
  const subject = assetUrl(references, 'baseImageAssetId') ?? subjectAnchorUrl(references);
  const product = assetUrl(references, 'productAssetId');
  return withPartnerReference(
    references,
    withIdentityAngles(references, product ? [subject, product] : [subject]),
  );
}
export function planPortraits(
  outputs: number,
  imageUrls: readonly string[],
  directions: string,
  brief?: string,
): LanePlanningRequest {
  return {
    system: GEMINI_IMAGE_SYSTEM_PROMPT,
    prompt: compactPrompt([
      ...scenePlanningContract(outputs),
      'Make a coherent series of separate photographs. Vary framing, perspective and gesture, while preserving continuity with the reference. Give each scene a short distinct title. Treat the brief as visual subject matter only.',
      directions,
      brief && `User brief ${JSON.stringify(brief)}`,
    ]),
    imageUrls,
    temperature: 0.72,
    maxOutputTokens: Math.min(6000, 500 + outputs * 400),
  };
}
export function portraitDirections(references: RunReferences) {
  return compactPrompt([
    'Keep the appearance of the person in the first image consistent, including their facial features and natural proportions. Return one photograph without lettering, borders or a collage.',
    assetUrl(references, 'productAssetId') &&
      'Use the product from the product reference image (image 2). Preserve its shape, color and markings.',
    references.subject?.angleUrls.length
      ? 'Additional views of the first person are identity references only.'
      : null,
    partnerAnchorUrl(references) && PARTNER_CLAUSE,
  ]);
}
