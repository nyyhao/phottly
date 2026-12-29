import { z } from 'zod';
import { accountSummaryResponse, audienceSchema } from './accounts';
import { subscriptionSummaryResponse } from './billing';
import { isoDateTime, pageOf, pageQuery, uuidParam } from './common';
import {
  adminQueueEntryResponse,
  modeAvailabilitySchema,
  modeKeySchema,
  modelKeySchema,
  outputKindSchema,
  providerSchema,
} from './generation';
import { roleSchema } from './identity';
import { assetOriginSchema, mediaTypeSchema } from './media';
import { reportResponse, suspensionResponse } from './moderation';
export const listAdminUsersQuery = pageQuery.extend({
  userId: uuidParam.optional(),
  email: z.string().trim().min(3).max(320).optional(),
});
export type ListAdminUsersQuery = z.infer<typeof listAdminUsersQuery>;
const adminUserListItemResponse = z.object({
  userId: uuidParam,
  email: z.string().nullable(),
  createdAt: isoDateTime,
  role: roleSchema,
  audience: audienceSchema,
  onboarded: z.boolean(),
  onboardedAt: isoDateTime.nullable(),
  subscription: subscriptionSummaryResponse,
  creditBalance: z.number().int(),
  suspension: suspensionResponse.nullable(),
});
export const listAdminUsersResponse = pageOf(adminUserListItemResponse).extend({ total: z.number().int() });
export type AdminUserListItemResponse = z.infer<typeof adminUserListItemResponse>;
export type ListAdminUsersResponse = z.infer<typeof listAdminUsersResponse>;
export const getAdminUserResponse = z.object({
  userId: uuidParam,
  email: z.string().nullable(),
  createdAt: isoDateTime,
  role: roleSchema,
  account: accountSummaryResponse,
  subscription: subscriptionSummaryResponse,
  creditBalance: z.number().int(),
  suspension: suspensionResponse.nullable(),
  counts: z.object({
    jobs: z.number().int(),
    assets: z.number().int(),
    uploads: z.number().int(),
    references: z.number().int(),
  }),
  recentJobs: z.array(adminQueueEntryResponse),
  recentTransactions: z.array(
    z.object({
      id: z.string(),
      transactionType: z.string(),
      amount: z.number().int(),
      description: z.string().nullable(),
      createdAt: isoDateTime,
    }),
  ),
});
export type GetAdminUserResponse = z.infer<typeof getAdminUserResponse>;
export const adminStatsResponse = z.object({
  accounts: z.object({ total: z.number().int() }),
  media: z.object({ totalAssets: z.number().int(), totalStorageBytes: z.number().int() }),
});
export const storageReconciliationQuery = pageQuery;
export const storageReconciliationRowResponse = z.object({
  assetId: uuidParam,
  ownerId: uuidParam,
  objectKey: z.string(),
  objectFound: z.boolean(),
  thumbnailExpected: z.boolean(),
  thumbnailFound: z.boolean().nullable(),
});
export const storageReconciliationResponse = pageOf(storageReconciliationRowResponse);
export const adminAssetPromptResponse = z.object({
  assetId: uuidParam,
  ownerId: uuidParam,
  origin: assetOriginSchema,
  runId: uuidParam.nullable(),
  mode: modeKeySchema.nullable(),
  model: modelKeySchema.nullable(),
  prompt: z.string().nullable(),
  jobPrompt: z.string().nullable(),
});
export type AdminAssetPromptResponse = z.infer<typeof adminAssetPromptResponse>;
export const adminReportListItemResponse = reportResponse.extend({
  reporterEmail: z.string().nullable(),
  runMode: modeKeySchema.nullable(),
  renderModel: modelKeySchema.nullable(),
  chargedCredits: z.number().int().nullable(),
  slotTitle: z.string().nullable(),
  assetMediaType: mediaTypeSchema.nullable(),
  previewUrl: z.string().nullable(),
});
export type AdminReportListItemResponse = z.infer<typeof adminReportListItemResponse>;
export const listAdminReportsResponse = pageOf(adminReportListItemResponse);
export const adminRunListItemResponse = adminQueueEntryResponse.extend({
  ownerEmail: z.string().nullable(),
});
export type AdminRunListItemResponse = z.infer<typeof adminRunListItemResponse>;
export const listAdminRunsResponse = pageOf(adminRunListItemResponse).extend({ total: z.number().int() });
export type ListAdminRunsResponse = z.infer<typeof listAdminRunsResponse>;
export const bucketObjectStatusSchema = z.enum([
  'tracked',
  'archived_present',
  'orphan',
  'thumbnail',
  'temp',
  'known',
  'odd',
]);
export type BucketObjectStatus = z.infer<typeof bucketObjectStatusSchema>;
export const adminBucketScanQuery = z.object({
  status: bucketObjectStatusSchema.or(z.literal('all')).optional(),
  since: z.string().optional(),
  user: z.string().trim().optional(),
  thumbs: z.literal('show').optional(),
  refresh: z.literal('1').optional(),
  scanPrefix: z.string().trim().optional(),
  prefix: z.string().trim().optional(),
  offset: z.coerce.number().int().min(0).max(500000).optional(),
  limit: z.coerce.number().int().min(1).max(120).optional(),
});
export const adminBucketObjectResponse = z.object({
  key: z.string(),
  sizeBytes: z.number().int(),
  lastModified: z.string(),
  prefix: z.string(),
  ownerId: uuidParam.nullable(),
  status: bucketObjectStatusSchema,
  previewUrl: z.string().nullable(),
});
export const adminBucketScanResponse = z.object({
  summary: z.object({
    totalObjects: z.number().int(),
    totalBytes: z.number(),
    byStatus: z.record(bucketObjectStatusSchema, z.number().int()),
    byPrefix: z.record(z.string(), z.number().int()),
    missingInBucket: z.number().int(),
    truncated: z.boolean(),
  }),
  missingInBucket: z.array(z.object({ objectKey: z.string(), ownerId: uuidParam })),
  objects: z.array(adminBucketObjectResponse),
  filteredTotal: z.number().int(),
  offset: z.number().int(),
  limit: z.number().int(),
  hasMore: z.boolean(),
  scannedAt: z.string(),
});
export type AdminBucketScanResponse = z.infer<typeof adminBucketScanResponse>;
export const adminModeResponse = z.object({
  key: modeKeySchema,
  labels: z.object({ product: z.string(), short: z.string() }),
  outputKind: outputKindSchema,
  defaultAvailability: modeAvailabilitySchema,
  override: modeAvailabilitySchema.nullable(),
  availability: modeAvailabilitySchema,
  models: z.array(modelKeySchema),
  planning: z.enum(['none', 'static', 'llm']),
});
export type AdminModeResponse = z.infer<typeof adminModeResponse>;
export const setModeAvailabilityRequest = z.object({
  mode: modeKeySchema,
  availability: modeAvailabilitySchema.nullable(),
});
export type SetModeAvailabilityRequest = z.infer<typeof setModeAvailabilityRequest>;
export const adminProviderResponse = z.object({
  id: providerSchema,
  label: z.string(),
  configured: z.boolean(),
  credentialEnv: z.array(z.string()),
  imageModels: z.array(modelKeySchema),
  videoModels: z.array(modelKeySchema),
  textModels: z.array(z.string()),
  enabled: z.boolean(),
  priority: z.number().int(),
});
export type AdminProviderResponse = z.infer<typeof adminProviderResponse>;
export const adminProvidersResponse = z.object({
  providers: z.array(adminProviderResponse),
  coverage: z.array(z.object({ model: modelKeySchema, label: z.string(), providers: z.array(providerSchema) })),
});
export type AdminProvidersResponse = z.infer<typeof adminProvidersResponse>;
export const saveProviderRoutingRequest = z.object({
  providers: z.array(z.object({ provider: providerSchema, enabled: z.boolean() })).min(1),
});
export type SaveProviderRoutingRequest = z.infer<typeof saveProviderRoutingRequest>;
