import { z } from 'zod';
import { defineMode } from '@/server/contexts/generation/domain/modes/mode-definition';
import { VIDEO_QUALITIES } from '@/server/contexts/generation/domain/models/render-spec';
export const CREATE_VIDEO_ASPECT_RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] as const;
export type CreateVideoAspectRatio = (typeof CREATE_VIDEO_ASPECT_RATIOS)[number];
export const CREATE_VIDEO_DURATIONS_SECONDS = [
  4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30,
] as const;
export type CreateVideoDurationSeconds = (typeof CREATE_VIDEO_DURATIONS_SECONDS)[number];
export const CREATE_VIDEO_PROMPT_MAX_LENGTH = 4000;
const createVideoInput = z
  .object({
    prompt: z
      .string()
      .transform((value) => value.replace(/\s+/g, ' ').trim())
      .pipe(z.string().min(1).max(CREATE_VIDEO_PROMPT_MAX_LENGTH)),
    aspectRatio: z.enum(CREATE_VIDEO_ASPECT_RATIOS).default('16:9'),
    quality: z.enum(VIDEO_QUALITIES).default('std'),
    durationSeconds: z.literal(CREATE_VIDEO_DURATIONS_SECONDS).default(6),
    startFrameAssetId: z.uuid().optional(),
  })
  .strict();
export type CreateVideoInput = z.output<typeof createVideoInput>;
export const definition = defineMode<CreateVideoInput>({
  key: 'create_video',
  version: 1,
  lifecycle: 'active',
  labels: { product: 'Create video', short: 'Create Video' },
  outputKind: 'video',
  surfaces: { allowed: ['create', 'workflow'], default: 'create' },
  subject: 'none',
  input: {
    schema: createVideoInput,
    references: [{ field: 'startFrameAssetId', kind: 'asset', mediaType: 'image' }],
    adminOnlyFields: [],
  },
  outputs: { min: 1, max: 1, default: 1 },
  models: {
    allowed: [
      'kling-3-0-video',
      'seedance-2',
      'seedance-2-fast',
      'seedance-2-5',
      'seedance-2-6',
      'seedance-2-6-flash',
    ],
    default: 'kling-3-0-video',
  },
  access: { entitlement: 'video', teaserEligible: false, accountGuards: ['ai_consent', 'age'] },
  moderation: { textFields: ['prompt'], images: 'none', outputs: false },
  pricing: {
    charge: 'priced',
    planningFee: false,
    renderSpec: (input) => ({ kind: 'video', quality: input.quality, durationSeconds: input.durationSeconds }),
  },
  planning: { kind: 'none', shortfall: 'fail_run' },
  rendering: {
    anchorFirst: false,
    identityAngles: 'never',
    modelFit: (input) => ({ aspectRatio: input.aspectRatio, referenceImages: input.startFrameAssetId ? 1 : 0 }),
  },
  regeneration: { allowed: false, reason: 'Create has no per-slot regenerate; start a new run instead.' },
});
