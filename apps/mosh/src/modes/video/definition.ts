import { z } from 'zod';
import { defineMode } from '@/server/contexts/generation/domain/modes/mode-definition';
import { VIDEO_QUALITIES } from '@/server/contexts/generation/domain/models/render-spec';
export const VIDEO_STUDIO_MODELS = [
  'kling-3-0-video',
  'seedance-2-6',
  'seedance-2-6-flash',
  'seedance-2-5',
  'grok-imagine-1-5',
] as const;
export const VIDEO_MIN_DURATION_SECONDS = 1;
export const VIDEO_MAX_DURATION_SECONDS = 30;
export const VIDEO_PROMPT_MAX_LENGTH = 1500;
const videoInput = z
  .object({
    prompt: z
      .string()
      .transform((value) => value.replace(/\s+/g, ' ').trim())
      .pipe(z.string().min(1).max(VIDEO_PROMPT_MAX_LENGTH)),
    quality: z.enum(VIDEO_QUALITIES).default('std'),
    durationSeconds: z.number().int().min(VIDEO_MIN_DURATION_SECONDS).max(VIDEO_MAX_DURATION_SECONDS).default(6),
    startFrameAssetId: z.uuid().optional(),
  })
  .strict();
export type VideoInput = z.output<typeof videoInput>;
export const definition = defineMode<VideoInput>({
  key: 'video',
  version: 1,
  lifecycle: 'active',
  labels: { product: 'Video', short: 'Video' },
  outputKind: 'video',
  surfaces: { allowed: ['studio'], default: 'studio' },
  subject: 'required',
  input: {
    schema: videoInput,
    references: [{ field: 'startFrameAssetId', kind: 'asset', mediaType: 'image' }],
    adminOnlyFields: [],
  },
  outputs: { min: 1, max: 1, default: 1 },
  models: { allowed: [...VIDEO_STUDIO_MODELS], default: 'kling-3-0-video' },
  access: { entitlement: 'video', teaserEligible: false, accountGuards: ['ai_consent', 'age'] },
  moderation: { textFields: ['prompt'], images: 'none', outputs: false },
  pricing: {
    charge: 'priced',
    planningFee: false,
    renderSpec: (input) => ({ kind: 'video', quality: input.quality, durationSeconds: input.durationSeconds }),
  },
  planning: { kind: 'none', shortfall: 'fail_run' },
  rendering: { anchorFirst: false, identityAngles: 'never' },
  regeneration: { allowed: false, reason: 'A video run has one output; start a new run instead of regenerating.' },
});
