import { z } from 'zod';
import { STARTABLE_MODE_KEYS } from '@/modes/_registry/keys';
import { RETIRED_MODE_KEYS } from '@/modes/_registry/retired';
import { isoDateTime, pageOf, pageQuery, uuidParam } from './common';
export const surfaceSchema = z.enum([
  'studio',
  'inspiration',
  'ugc',
  'custom',
  'create',
  'json',
  'ultrareal',
  'workflow',
  'backoffice',
]);
export type Surface = z.infer<typeof surfaceSchema>;
export const runStatusSchema = z.enum(['queued', 'running', 'completed', 'failed', 'cancelled']);
export const runStageSchema = z.enum(['planning', 'rendering', 'finalizing']);
export const slotStatusSchema = z.enum([
  'pending',
  'rendering',
  'delivered',
  'failed',
  'blocked',
  'cancelled',
  'skipped',
  'lost',
]);
export const failureCodeSchema = z.enum([
  'provider_error',
  'planning_failed',
  'moderation_blocked',
  'timeout',
  'internal',
  'cancelled_by_admin',
]);
export const providerSchema = z.enum(['poyo', 'kie', 'replicate', 'deepseek', 'openai', 'fal', 'wavespeed']);
export const providerCallStageSchema = z.enum(['planning', 'render', 'moderation']);
export const providerCallStatusSchema = z.enum(['submitted', 'succeeded', 'failed', 'cancelled']);
export const modeEntitlementSchema = z.enum(['ultrareal_modes', 'video', 'image_to_json']);
export const modeAvailabilitySchema = z.enum(['active', 'admin_only', 'disabled']);
export type ModeAvailability = z.infer<typeof modeAvailabilitySchema>;
export const outputKindSchema = z.enum(['image', 'video', 'json']);
export const modeSubjectSchema = z.enum(['required', 'optional', 'none']);
export const imageResolutionSchema = z.enum(['1K', '2K', '4K']);
export const videoQualitySchema = z.enum(['std', 'pro', '4K', '480p', '720p', '1080p']);
export const modeKeySchema = z.enum([...STARTABLE_MODE_KEYS, ...RETIRED_MODE_KEYS]);
export type ModeKey = z.infer<typeof modeKeySchema>;
export const modelKeySchema = z.enum([
  'nano-banana-2',
  'nano-banana-2-lite',
  'nano-banana-pro',
  'gpt-image-2',
  'seedream-5-pro',
  'gpt-image-2-5-flare',
  'gpt-image-2-5-sunburst',
  'nano-banana-3',
  'gpt-image-2-6-flare',
  'gpt-image-2-6-sunburst',
  'kling-3-0-video',
  'seedance-2',
  'seedance-2-fast',
  'seedance-2-5',
  'seedance-2-6',
  'seedance-2-6-flash',
  'grok-imagine-1-5',
  'z-image',
]);
const renderSpecSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('image'), resolution: imageResolutionSchema }),
  z.object({
    kind: z.literal('video'),
    quality: videoQualitySchema,
    durationSeconds: z.number().int().positive(),
  }),
]);
const failureSchema = z.object({ code: failureCodeSchema, message: z.string() });
export const imagePromptDocumentResponse = z.object({
  meta_data: z.object({
    style: z.string(),
    aspect_ratio: z.string(),
  }),
  prompt_components: z.object({
    subject: z.string(),
    environment: z.string(),
    lighting: z.string(),
    camera_gear: z.string(),
    processing: z.string(),
    imperfections: z.string(),
  }),
  full_prompt_string: z.string(),
  negative_prompt: z.string(),
});
export type ImagePromptDocumentResponse = z.infer<typeof imagePromptDocumentResponse>;
const runSlotSchema = z.object({
  index: z.number().int().nonnegative(),
  status: slotStatusSchema,
  title: z.string().nullable(),
  failureCode: failureCodeSchema.nullable(),
  assetId: uuidParam.nullable(),
  deliveryUrl: z.string().nullable(),
  document: imagePromptDocumentResponse.nullable(),
});
export const runViewResponse = z.object({
  id: uuidParam,
  mode: modeKeySchema,
  surface: surfaceSchema,
  subjectPersonaId: uuidParam.nullable(),
  status: runStatusSchema,
  stage: runStageSchema.nullable(),
  requestedOutputs: z.number().int().nonnegative(),
  deliveredCount: z.number().int().nonnegative(),
  chargedCredits: z.number().int().nonnegative(),
  refundedCredits: z.number().int().nonnegative(),
  failure: failureSchema.nullable(),
  createdAt: isoDateTime,
  startedAt: isoDateTime.nullable(),
  finishedAt: isoDateTime.nullable(),
  cancelledAt: isoDateTime.nullable(),
  referenceAssetIds: z.array(uuidParam),
  slots: z.array(runSlotSchema),
});
export type RunViewResponse = z.infer<typeof runViewResponse>;
const modeCatalogModelResponse = z.object({
  key: modelKeySchema,
  label: z.string(),
  isDefault: z.boolean(),
  planningFeeCredits: z.number().int().nonnegative().nullable(),
  prices: z.array(z.object({ renderSpec: renderSpecSchema, perOutputCredits: z.number().int().nonnegative() })),
});
export const referenceAssetPurposeSchema = z.enum([
  'face',
  'reference',
  'product',
  'inspiration',
  'workflow_input',
  'output',
]);
export type ReferenceAssetPurposeResponse = z.infer<typeof referenceAssetPurposeSchema>;
export const modeInputReferenceSchema = z.discriminatedUnion('kind', [
  z.object({
    field: z.string(),
    kind: z.literal('asset'),
    mediaType: outputKindSchema,
    purposes: z.array(referenceAssetPurposeSchema).optional(),
  }),
  z.object({ field: z.string(), kind: z.literal('persona') }),
  z.object({ field: z.string(), kind: z.literal('catalog_tile') }),
]);
export type ModeInputReferenceResponse = z.infer<typeof modeInputReferenceSchema>;
export interface ModeInputJsonSchema {
  readonly type?: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean';
  readonly properties?: Readonly<Record<string, ModeInputJsonSchema>>;
  readonly required?: readonly string[];
  readonly enum?: readonly (string | number | boolean)[];
  readonly items?: ModeInputJsonSchema;
  readonly minItems?: number;
  readonly maxItems?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly default?: unknown;
  readonly format?: 'uuid';
  readonly anyOf?: readonly ModeInputJsonSchema[];
}
export const inputJsonSchemaSchema: z.ZodType<ModeInputJsonSchema> = z.lazy(() =>
  z
    .object({
      type: z.enum(['object', 'array', 'string', 'number', 'integer', 'boolean']).optional(),
      properties: z.record(z.string(), inputJsonSchemaSchema).optional(),
      required: z.array(z.string()).optional(),
      enum: z.array(z.union([z.string(), z.number(), z.boolean()])).optional(),
      items: inputJsonSchemaSchema.optional(),
      minItems: z.number().int().nonnegative().optional(),
      maxItems: z.number().int().nonnegative().optional(),
      minimum: z.number().optional(),
      maximum: z.number().optional(),
      minLength: z.number().int().nonnegative().optional(),
      maxLength: z.number().int().nonnegative().optional(),
      default: z.unknown().optional(),
      format: z.literal('uuid').optional(),
      anyOf: z.array(inputJsonSchemaSchema).optional(),
    })
    .strict(),
);
export const modeCatalogResponse = z.array(
  z.object({
    key: modeKeySchema,
    labels: z.object({ product: z.string(), short: z.string() }),
    outputKind: outputKindSchema,
    surfaces: z.object({ allowed: z.array(surfaceSchema), default: surfaceSchema }),
    subject: modeSubjectSchema,
    outputs: z.object({
      min: z.number().int().positive(),
      max: z.number().int().positive(),
      default: z.number().int().positive(),
      offered: z.array(z.number().int().positive()).optional(),
    }),
    teaserEligible: z.boolean(),
    locked: z.object({ reason: z.literal('entitlement_missing'), entitlement: modeEntitlementSchema }).nullable(),
    regeneration: z.object({ allowed: z.boolean(), reason: z.string().nullable() }),
    models: z.array(modeCatalogModelResponse),
    input: z.object({
      schema: inputJsonSchemaSchema,
      references: z.array(modeInputReferenceSchema),
      adminOnlyFields: z.array(z.string()),
    }),
  }),
);
export type ModeCatalogResponse = z.infer<typeof modeCatalogResponse>;
const runDraftBody = z.object({
  mode: z.string().min(1),
  surface: surfaceSchema.optional(),
  subjectPersonaId: uuidParam.nullable().optional(),
  outputs: z.number().int().positive().optional(),
  model: z.string().min(1).optional(),
  input: z.unknown(),
});
export const quoteRunBody = runDraftBody;
export type QuoteRunBody = z.infer<typeof quoteRunBody>;
export const quoteRunResponse = z.object({
  chargedCredits: z.number().int().nonnegative(),
  planningFeeCredits: z.number().int().nonnegative(),
  perOutputCredits: z.number().int().nonnegative(),
  outputs: z.number().int().positive(),
  model: modelKeySchema,
});
export type QuoteRunResponse = z.infer<typeof quoteRunResponse>;
export const startRunBody = runDraftBody;
export type StartRunBody = z.infer<typeof startRunBody>;
export const startRunResponse = z.object({
  runId: uuidParam,
  status: runStatusSchema,
  chargedCredits: z.number().int().nonnegative(),
  created: z.boolean(),
});
export type StartRunResponse = z.infer<typeof startRunResponse>;
export const listRunsQuery = pageQuery.extend({
  surface: surfaceSchema.optional(),
  subjectPersonaId: uuidParam.optional(),
  status: runStatusSchema.optional(),
});
export type ListRunsQuery = z.infer<typeof listRunsQuery>;
export const listRunsResponse = pageOf(runViewResponse);
export const runParams = z.object({ runId: uuidParam });
export type RunParams = z.infer<typeof runParams>;
export const getRunResponse = runViewResponse;
export const cancelRunResponse = runViewResponse;
export const regenerateSlotParams = z.object({ runId: uuidParam, index: z.coerce.number().int().nonnegative() });
export type RegenerateSlotParams = z.infer<typeof regenerateSlotParams>;
export const regenerateSlotResponse = startRunResponse;
export type RegenerateSlotResponse = StartRunResponse;
export const resolveInspirationLinkBody = z.object({ url: z.string().trim().min(1).max(2048) });
export type ResolveInspirationLinkBody = z.infer<typeof resolveInspirationLinkBody>;
export const resolveInspirationLinkResponse = z.object({ assetId: uuidParam, sourceUrl: z.string() });
export type ResolveInspirationLinkResponse = z.infer<typeof resolveInspirationLinkResponse>;
export const adminListRunsQuery = pageQuery.extend({
  status: runStatusSchema.optional(),
  ownerId: uuidParam.optional(),
  mode: modeKeySchema.optional(),
});
export type AdminListRunsQuery = z.infer<typeof adminListRunsQuery>;
export const adminQueueEntryResponse = z.object({
  id: uuidParam,
  ownerId: uuidParam,
  mode: modeKeySchema,
  surface: surfaceSchema,
  status: runStatusSchema,
  stage: runStageSchema.nullable(),
  requestedOutputs: z.number().int().nonnegative(),
  deliveredCount: z.number().int().nonnegative(),
  chargedCredits: z.number().int().nonnegative(),
  model: modelKeySchema.nullable(),
  prompt: z.string().nullable(),
  failure: failureSchema.nullable(),
  createdAt: isoDateTime,
  startedAt: isoDateTime.nullable(),
  finishedAt: isoDateTime.nullable(),
});
export type AdminQueueEntryResponse = z.infer<typeof adminQueueEntryResponse>;
export const adminListRunsResponse = pageOf(adminQueueEntryResponse);
export const adminRunParams = z.object({ id: uuidParam });
export type AdminRunParams = z.infer<typeof adminRunParams>;
export const adminCancelRunResponse = runViewResponse;
export const providerCallRecordResponse = z.object({
  id: z.string(),
  runId: uuidParam,
  slotIndex: z.number().int().nonnegative().nullable(),
  stage: providerCallStageSchema,
  provider: providerSchema,
  status: providerCallStatusSchema,
  model: z.string(),
  taskId: z.string().nullable(),
  attempt: z.number().int().positive(),
  isFallback: z.boolean(),
  errorCode: failureCodeSchema.nullable(),
  request: z.unknown().nullable(),
  errorDetail: z.string().nullable(),
  startedAt: isoDateTime,
  finishedAt: isoDateTime.nullable(),
});
export type ProviderCallRecordResponse = z.infer<typeof providerCallRecordResponse>;
export const adminGetRunTraceResponse = z.object({
  run: runViewResponse.extend({ input: z.unknown(), renderModel: z.string().nullable() }),
  providerCalls: z.array(providerCallRecordResponse),
});
export type AdminGetRunTraceResponse = z.infer<typeof adminGetRunTraceResponse>;
export const adminProviderUsageQuery = z.object({ since: isoDateTime.optional() });
export type AdminProviderUsageQuery = z.infer<typeof adminProviderUsageQuery>;
export const adminProviderUsageResponse = z.object({
  calls: z.array(
    z.object({
      provider: providerSchema,
      status: providerCallStatusSchema,
      count: z.number().int().nonnegative(),
    }),
  ),
  fallbacks: z.array(z.object({ provider: providerSchema, count: z.number().int().nonnegative() })),
});
export type AdminProviderUsageResponse = z.infer<typeof adminProviderUsageResponse>;
export const adminSlideshowDeckSlideResponse = z.object({
  index: z.number().int().nonnegative(),
  status: slotStatusSchema,
  failureCode: z.string().nullable(),
  assetId: uuidParam.nullable(),
  imageUrl: z.string().nullable(),
  regeneration: z
    .object({
      runId: uuidParam,
      status: runStatusSchema,
      assetId: uuidParam.nullable(),
      imageUrl: z.string().nullable(),
    })
    .nullable(),
  burnedAssetId: uuidParam.nullable(),
  burnedImageUrl: z.string().nullable(),
  role: z.string().nullable(),
  shotKind: z.string().nullable(),
  text: z.string().nullable(),
  subText: z.string().nullable(),
  prompt: z.string().nullable(),
});
export const adminSlideshowDeckResponse = z.object({
  runId: uuidParam,
  ownerId: uuidParam,
  status: runStatusSchema,
  createdAt: isoDateTime,
  deck: z
    .object({
      niche: z.string(),
      lane: z.string(),
      topic: z.string(),
      caption: z.string(),
      hashtags: z.array(z.string()),
      textStyle: z.string(),
      textPosition: z.string(),
    })
    .nullable(),
  slides: z.array(adminSlideshowDeckSlideResponse),
});
export type AdminSlideshowDeckResponse = z.infer<typeof adminSlideshowDeckResponse>;
export const burnSlideshowDeckBody = z
  .object({
    textStyle: z.enum(['classic_white', 'pill', 'small_lower']).optional(),
    textPosition: z.enum(['center', 'upper_third', 'lower_third']).optional(),
  })
  .strict();
export type BurnSlideshowDeckBody = z.infer<typeof burnSlideshowDeckBody>;
export const burnSlideshowDeckResponse = z.object({ burnedAssetIds: z.array(uuidParam) });
export type BurnSlideshowDeckResponse = z.infer<typeof burnSlideshowDeckResponse>;
