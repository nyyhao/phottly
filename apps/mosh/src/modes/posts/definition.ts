import { z } from 'zod';
import { IMAGE_MODEL_KEYS } from '@/server/contexts/generation/domain/models/model-keys';
import { defineMode } from '@/server/contexts/generation/domain/modes/mode-definition';
const postsInput = z
  .object({
    prompt: z.string().trim().max(2000).optional(),
    baseImageAssetId: z.uuid().optional(),
    productAssetId: z.uuid().optional(),
    partnerPersonaId: z.uuid().optional(),
    teaser: z.literal(true).optional(),
  })
  .strict();
export type PostsInput = z.output<typeof postsInput>;
export const definition = defineMode<PostsInput>({
  key: 'posts',
  version: 1,
  lifecycle: 'active',
  labels: { product: 'Photoshoot', short: 'Photoshoot' },
  outputKind: 'image',
  surfaces: { allowed: ['studio', 'workflow'], default: 'studio' },
  subject: 'required',
  input: {
    schema: postsInput,
    references: [
      { field: 'baseImageAssetId', kind: 'asset', mediaType: 'image', purposes: ['face', 'reference', 'output'] },
      { field: 'productAssetId', kind: 'asset', mediaType: 'image', purposes: ['product'] },
      { field: 'partnerPersonaId', kind: 'persona' },
    ],
    adminOnlyFields: [],
  },
  outputs: { min: 3, max: 12, default: 6 },
  models: { allowed: IMAGE_MODEL_KEYS, default: 'nano-banana-2' },
  access: { entitlement: null, teaserEligible: true, accountGuards: ['ai_consent', 'age'] },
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
