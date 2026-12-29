import { z } from 'zod';
import { defineMode } from '@/server/contexts/generation/domain/modes/mode-definition';
export const CREATE_IMAGE_ASPECT_RATIOS = [
  '1:1',
  '2:3',
  '3:2',
  '4:3',
  '3:4',
  '4:5',
  '5:4',
  '16:9',
  '9:16',
  '21:9',
] as const;
export type CreateImageAspectRatio = (typeof CREATE_IMAGE_ASPECT_RATIOS)[number];
export const CREATE_IMAGE_PROMPT_MAX_LENGTH = 4000;
export const CREATE_IMAGE_MAX_REFERENCES = 16;
const createImageInput = z
  .object({
    prompt: z
      .string()
      .transform((value) => value.replace(/\s+/g, ' ').trim())
      .pipe(z.string().min(1).max(CREATE_IMAGE_PROMPT_MAX_LENGTH)),
    aspectRatio: z.enum(CREATE_IMAGE_ASPECT_RATIOS).default('1:1'),
    referenceAssetIds: z.array(z.uuid()).max(CREATE_IMAGE_MAX_REFERENCES).default([]),
  })
  .strict();
export type CreateImageInput = z.output<typeof createImageInput>;
export const definition = defineMode<CreateImageInput>({
  key: 'create_image',
  version: 1,
  lifecycle: 'active',
  labels: { product: 'Create image', short: 'Create Image' },
  outputKind: 'image',
  surfaces: { allowed: ['custom', 'create', 'workflow'], default: 'custom' },
  subject: 'none',
  input: {
    schema: createImageInput,
    references: [{ field: 'referenceAssetIds', kind: 'asset', mediaType: 'image' }],
    adminOnlyFields: [],
  },
  outputs: { min: 1, max: 1, default: 1 },
  models: {
    allowed: [
      'nano-banana-2',
      'nano-banana-pro',
      'gpt-image-2',
      'seedream-5-pro',
      'gpt-image-2-5-flare',
      'gpt-image-2-5-sunburst',
      'nano-banana-3',
      'gpt-image-2-6-flare',
      'gpt-image-2-6-sunburst',
    ],
    default: 'nano-banana-2',
  },
  access: { entitlement: null, teaserEligible: false, accountGuards: ['ai_consent', 'age'] },
  moderation: { textFields: ['prompt'], images: 'all_references', outputs: true },
  pricing: {
    charge: 'priced',
    planningFee: false,
    renderSpec: () => ({ kind: 'image', resolution: '1K' }),
  },
  planning: { kind: 'none', shortfall: 'fail_run' },
  rendering: {
    anchorFirst: false,
    identityAngles: 'never',
    modelFit: (input) => ({ aspectRatio: input.aspectRatio, referenceImages: input.referenceAssetIds.length }),
  },
  regeneration: { allowed: false, reason: 'Create has no per-slot regenerate; start a new run instead.' },
});
