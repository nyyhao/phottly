import { z } from 'zod';
import { defineMode } from '@/server/contexts/generation/domain/modes/mode-definition';
const ultrarealRemixInput = z
  .object({
    baseImageAssetId: z.uuid().optional(),
    sourceAssetId: z.uuid().optional(),
  })
  .strict();
export type UltrarealRemixInput = z.output<typeof ultrarealRemixInput>;
export const definition = defineMode<UltrarealRemixInput>({
  key: 'ultrareal_remix',
  version: 1,
  lifecycle: 'active',
  labels: { product: 'Remix', short: 'Remix' },
  outputKind: 'image',
  surfaces: { allowed: ['studio'], default: 'studio' },
  subject: 'required',
  input: {
    schema: ultrarealRemixInput,
    references: [
      { field: 'baseImageAssetId', kind: 'asset', mediaType: 'image', purposes: ['face', 'reference', 'output'] },
      { field: 'sourceAssetId', kind: 'asset', mediaType: 'image', purposes: ['face', 'output'] },
    ],
    adminOnlyFields: [],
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
    default: 'gpt-image-2',
  },
  access: { entitlement: 'ultrareal_modes', teaserEligible: false, accountGuards: ['ai_consent', 'age'] },
  moderation: { textFields: [], images: 'all_references', outputs: true },
  pricing: {
    charge: 'priced',
    planningFee: false,
    renderSpec: () => ({ kind: 'image', resolution: '1K' }),
  },
  planning: { kind: 'llm', shortfall: 'skip_and_refund' },
  rendering: { anchorFirst: false, identityAngles: 'never' },
  regeneration: { allowed: true },
});
