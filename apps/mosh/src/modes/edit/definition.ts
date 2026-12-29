import { z } from 'zod';
import { IMAGE_MODEL_KEYS } from '@/server/contexts/generation/domain/models/model-keys';
import { defineMode } from '@/server/contexts/generation/domain/modes/mode-definition';
export const EDIT_PROMPT_MAX_LENGTH = 4000;
const editInput = z
  .object({
    prompt: z
      .string()
      .transform((value) => value.trim())
      .pipe(z.string().min(1).max(EDIT_PROMPT_MAX_LENGTH)),
    sourceAssetId: z.uuid(),
  })
  .strict();
export type EditInput = z.output<typeof editInput>;
export const definition = defineMode<EditInput>({
  key: 'edit',
  version: 1,
  lifecycle: 'active',
  labels: { product: 'Edit', short: 'Edit' },
  outputKind: 'image',
  surfaces: { allowed: ['studio'], default: 'studio' },
  subject: 'required',
  input: {
    schema: editInput,
    references: [{ field: 'sourceAssetId', kind: 'asset', mediaType: 'image', purposes: ['face', 'output'] }],
    adminOnlyFields: [],
  },
  outputs: { min: 1, max: 12, default: 1 },
  models: { allowed: IMAGE_MODEL_KEYS, default: 'nano-banana-2' },
  access: { entitlement: null, teaserEligible: false, accountGuards: ['ai_consent', 'age'] },
  moderation: { textFields: ['prompt'], images: 'none', outputs: true },
  pricing: {
    charge: 'priced',
    planningFee: false,
    renderSpec: () => ({ kind: 'image', resolution: '1K' }),
  },
  planning: { kind: 'static', shortfall: 'fail_run' },
  rendering: { anchorFirst: false, identityAngles: 'never' },
  regeneration: { allowed: true },
});
