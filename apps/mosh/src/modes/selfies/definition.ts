import { z } from 'zod';
import { IMAGE_MODEL_KEYS } from '@/server/contexts/generation/domain/models/model-keys';
import { defineMode } from '@/server/contexts/generation/domain/modes/mode-definition';
export const SELFIES_STYLES = ['normal', 'casual'] as const;
export type SelfiesStyle = (typeof SELFIES_STYLES)[number];
const selfiesInput = z
  .object({
    style: z.enum(SELFIES_STYLES).default('casual'),
    prompt: z.string().trim().max(2000).optional(),
    baseImageAssetId: z.uuid().optional(),
    partnerPersonaId: z.uuid().optional(),
  })
  .strict();
export type SelfiesInput = z.output<typeof selfiesInput>;
export const definition = defineMode<SelfiesInput>({
  key: 'selfies',
  version: 1,
  lifecycle: 'active',
  labels: { product: 'Selfies', short: 'Selfies' },
  outputKind: 'image',
  surfaces: { allowed: ['studio', 'workflow'], default: 'studio' },
  subject: 'required',
  input: {
    schema: selfiesInput,
    references: [
      { field: 'baseImageAssetId', kind: 'asset', mediaType: 'image', purposes: ['face', 'reference', 'output'] },
      { field: 'partnerPersonaId', kind: 'persona' },
    ],
    adminOnlyFields: [],
  },
  outputs: { min: 3, max: 12, default: 6 },
  models: { allowed: IMAGE_MODEL_KEYS, default: 'nano-banana-2' },
  access: { entitlement: null, teaserEligible: false, accountGuards: ['ai_consent', 'age'] },
  moderation: { textFields: ['prompt'], images: 'all_references', outputs: true },
  pricing: {
    charge: 'priced',
    planningFee: true,
    renderSpec: () => ({ kind: 'image', resolution: '1K' }),
  },
  planning: { kind: 'llm', shortfall: 'skip_and_refund' },
  rendering: { anchorFirst: false, identityAngles: 'always' },
  regeneration: { allowed: true },
});
