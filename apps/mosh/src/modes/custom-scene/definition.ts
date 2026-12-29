import { z } from 'zod';
import { IMAGE_MODEL_KEYS } from '@/server/contexts/generation/domain/models/model-keys';
import { defineMode } from '@/server/contexts/generation/domain/modes/mode-definition';
export const CUSTOM_SCENE_PROMPT_MAX_LENGTH = 4000;
const customSceneInput = z
  .object({
    prompt: z
      .string()
      .transform((value) => value.trim())
      .pipe(z.string().min(1).max(CUSTOM_SCENE_PROMPT_MAX_LENGTH)),
    baseImageAssetId: z.uuid().optional(),
  })
  .strict();
export type CustomSceneInput = z.output<typeof customSceneInput>;
export const definition = defineMode<CustomSceneInput>({
  key: 'custom_scene',
  version: 1,
  lifecycle: 'active',
  labels: { product: 'Free mode', short: 'Free mode' },
  outputKind: 'image',
  surfaces: { allowed: ['studio', 'workflow'], default: 'studio' },
  subject: 'required',
  input: {
    schema: customSceneInput,
    references: [
      { field: 'baseImageAssetId', kind: 'asset', mediaType: 'image', purposes: ['face', 'reference', 'output'] },
    ],
    adminOnlyFields: [],
  },
  outputs: { min: 1, max: 12, default: 1 },
  models: { allowed: IMAGE_MODEL_KEYS, default: 'nano-banana-2' },
  access: { entitlement: null, teaserEligible: false, accountGuards: ['ai_consent', 'age'] },
  moderation: { textFields: ['prompt'], images: 'all_references', outputs: true },
  pricing: {
    charge: 'priced',
    planningFee: false,
    renderSpec: () => ({ kind: 'image', resolution: '1K' }),
  },
  planning: { kind: 'static', shortfall: 'fail_run' },
  rendering: { anchorFirst: false, identityAngles: 'always' },
  regeneration: { allowed: true },
});
