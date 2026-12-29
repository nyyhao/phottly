import { z } from 'zod';
import { defineMode } from '@/server/contexts/generation/domain/modes/mode-definition';
export const INSPIRATION_LANES = ['a', 'b'] as const;
export type InspirationLane = (typeof INSPIRATION_LANES)[number];
const inspirationInput = z
  .object({
    baseImageAssetId: z.uuid().optional(),
    inspirationAssetId: z.uuid(),
    lane: z.enum(INSPIRATION_LANES).default('a'),
  })
  .strict();
export type InspirationInput = z.output<typeof inspirationInput>;
export const definition = defineMode<InspirationInput>({
  key: 'inspiration',
  version: 1,
  lifecycle: 'active',
  labels: { product: 'Inspiration', short: 'Inspiration' },
  outputKind: 'image',
  surfaces: { allowed: ['inspiration'], default: 'inspiration' },
  subject: 'required',
  input: {
    schema: inspirationInput,
    references: [
      { field: 'baseImageAssetId', kind: 'asset', mediaType: 'image', purposes: ['face', 'reference', 'output'] },
      {
        field: 'inspirationAssetId',
        kind: 'asset',
        mediaType: 'image',
        purposes: ['inspiration', 'reference', 'product', 'output'],
      },
    ],
    adminOnlyFields: ['lane'],
  },
  outputs: { min: 2, max: 8, default: 4, offered: [2, 3, 4, 6, 8] },
  models: {
    allowed: [
      'nano-banana-2',
      'nano-banana-pro',
      'seedream-5-pro',
      'gpt-image-2-5-flare',
      'gpt-image-2-5-sunburst',
    ],
    default: 'nano-banana-2',
  },
  access: { entitlement: null, teaserEligible: false, accountGuards: ['ai_consent', 'age'] },
  moderation: { textFields: [], images: 'all_references', outputs: true },
  pricing: {
    charge: 'priced',
    planningFee: true,
    renderSpec: () => ({ kind: 'image', resolution: '1K' }),
  },
  planning: { kind: 'llm', shortfall: 'skip_and_refund' },
  rendering: { anchorFirst: false, identityAngles: 'always' },
  regeneration: { allowed: true },
});
