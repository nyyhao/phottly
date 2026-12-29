import { z } from 'zod';
import { defineMode } from '@/server/contexts/generation/domain/modes/mode-definition';
export const UGC_REACTION_EMOTIONS = [
  'shocked',
  'excited',
  'laughing',
  'crying',
  'disgusted',
  'skeptical',
  'angry',
  'confused',
  'cringe',
  'obsessed',
  'disappointed',
  'relieved',
  'smug',
  'nervous',
] as const;
export const UGC_REACTION_CONTEXT_MAX_LENGTH = 200;
const ugcReactionInput = z
  .object({
    emotions: z
      .array(z.enum(UGC_REACTION_EMOTIONS))
      .max(UGC_REACTION_EMOTIONS.length)
      .refine((emotions) => new Set(emotions).size === emotions.length, 'Each emotion can be picked once.')
      .default([]),
    context: z
      .string()
      .transform((value) => value.replace(/\s+/g, ' ').trim())
      .pipe(z.string().max(UGC_REACTION_CONTEXT_MAX_LENGTH))
      .optional(),
    baseImageAssetId: z.uuid().optional(),
  })
  .strict();
export type UgcReactionInput = z.output<typeof ugcReactionInput>;
export const definition = defineMode<UgcReactionInput>({
  key: 'ugc_reaction',
  version: 1,
  lifecycle: 'active',
  labels: { product: 'UGC Reaction', short: 'UGC' },
  outputKind: 'image',
  surfaces: { allowed: ['ugc'], default: 'ugc' },
  subject: 'required',
  input: {
    schema: ugcReactionInput,
    references: [
      { field: 'baseImageAssetId', kind: 'asset', mediaType: 'image', purposes: ['face', 'reference', 'output'] },
    ],
    adminOnlyFields: [],
  },
  outputs: { min: 3, max: 12, default: 6, offered: [3, 6, 9, 12] },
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
  moderation: { textFields: ['context'], images: 'all_references', outputs: true },
  pricing: {
    charge: 'priced',
    planningFee: true,
    renderSpec: () => ({ kind: 'image', resolution: '1K' }),
  },
  planning: { kind: 'llm', shortfall: 'skip_and_refund' },
  rendering: { anchorFirst: true, identityAngles: 'always' },
  regeneration: { allowed: true },
});
