import { z } from 'zod';
import { defineMode } from '@/server/contexts/generation/domain/modes/mode-definition';
export const ULTRAREAL_SELFIES_LIGHTING = ['bright', 'mix', 'dark'] as const;
export type UltrarealSelfiesLighting = (typeof ULTRAREAL_SELFIES_LIGHTING)[number];
const ultrarealSelfiesInput = z
  .object({
    baseImageAssetId: z.uuid().optional(),
    lighting: z.enum(ULTRAREAL_SELFIES_LIGHTING).default('bright'),
    identityAngles: z.literal('verbatim').optional(),
  })
  .strict();
export type UltrarealSelfiesInput = z.output<typeof ultrarealSelfiesInput>;
export const definition = defineMode<UltrarealSelfiesInput>({
  key: 'ultrareal_selfies',
  version: 1,
  lifecycle: 'active',
  labels: { product: 'UltraReal · Selfies', short: 'Selfies' },
  outputKind: 'image',
  surfaces: { allowed: ['ultrareal', 'workflow'], default: 'ultrareal' },
  subject: 'required',
  input: {
    schema: ultrarealSelfiesInput,
    references: [
      { field: 'baseImageAssetId', kind: 'asset', mediaType: 'image', purposes: ['face', 'reference', 'output'] },
    ],
    adminOnlyFields: ['identityAngles'],
  },
  outputs: { min: 1, max: 12, default: 4 },
  models: {
    allowed: [
      'nano-banana-2',
      'nano-banana-2-lite',
      'nano-banana-pro',
      'gpt-image-2',
      'seedream-5-pro',
      'gpt-image-2-5-flare',
      'gpt-image-2-5-sunburst',
    ],
    default: 'nano-banana-2-lite',
  },
  access: { entitlement: 'ultrareal_modes', teaserEligible: false, accountGuards: ['ai_consent', 'age'] },
  moderation: { textFields: [], images: 'all_references', outputs: true },
  pricing: {
    charge: 'priced',
    planningFee: false,
    renderSpec: () => ({ kind: 'image', resolution: '1K' }),
  },
  planning: { kind: 'llm', shortfall: 'skip_and_refund' },
  rendering: { anchorFirst: false, identityAngles: 'verbatim_lane_only' },
  regeneration: { allowed: true },
});
