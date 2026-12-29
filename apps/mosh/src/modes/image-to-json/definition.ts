import { z } from 'zod';
import { defineMode } from '@/server/contexts/generation/domain/modes/mode-definition';
export const IMAGE_TO_JSON_INSTRUCTIONS_MAX_LENGTH = 2000;
export const imageToJsonStyles = ['classic', 'smartphone'] as const;
export type ImageToJsonStyle = (typeof imageToJsonStyles)[number];
const imageToJsonInput = z
  .object({
    referenceAssetId: z.uuid(),
    style: z.enum(imageToJsonStyles).default('classic'),
    instructions: z
      .string()
      .transform((value) => value.trim())
      .pipe(z.string().max(IMAGE_TO_JSON_INSTRUCTIONS_MAX_LENGTH))
      .optional(),
  })
  .strict();
export type ImageToJsonInput = z.output<typeof imageToJsonInput>;
export const definition = defineMode<ImageToJsonInput>({
  key: 'image_to_json',
  version: 1,
  lifecycle: 'active',
  labels: { product: 'Image to JSON', short: 'JSON' },
  outputKind: 'json',
  surfaces: { allowed: ['json'], default: 'json' },
  subject: 'none',
  input: {
    schema: imageToJsonInput,
    references: [{ field: 'referenceAssetId', kind: 'asset', mediaType: 'image' }],
    adminOnlyFields: [],
  },
  outputs: { min: 1, max: 1, default: 1 },
  models: { allowed: ['nano-banana-2'], default: 'nano-banana-2' },
  access: { entitlement: 'image_to_json', teaserEligible: false, accountGuards: ['ai_consent', 'age'] },
  moderation: { textFields: ['instructions'], images: 'all_references', outputs: false },
  pricing: {
    charge: 'priced',
    planningFee: false,
    renderSpec: () => ({ kind: 'image', resolution: '1K' }),
  },
  planning: { kind: 'llm', shortfall: 'fail_run' },
  rendering: { anchorFirst: false, identityAngles: 'never' },
  regeneration: {
    allowed: false,
    reason: 'A regenerated slot reuses the stored document; start a new run for a fresh read.',
  },
});
