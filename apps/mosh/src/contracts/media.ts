import { z } from 'zod';
import { isoDateTime, pageOf, pageQuery, uuidParam } from './common';
export const mediaTypeSchema = z.enum(['image', 'video', 'json']);
export const libraryMediaTypeSchema = z.enum(['image', 'video']);
export const assetOriginSchema = z.enum(['upload', 'generation']);
export const assetPurposeSchema = z.enum([
  'face',
  'reference',
  'product',
  'inspiration',
  'workflow_input',
  'output',
]);
export const uploadablePurposeSchema = z.enum(['face', 'reference', 'product', 'inspiration', 'workflow_input']);
export type UploadablePurpose = z.infer<typeof uploadablePurposeSchema>;
export const thumbnailStatusSchema = z.enum(['none', 'ready', 'failed']);
export const deliveryVariantSchema = z.enum(['original', 'thumbnail']);
const MAX_ASSET_NAME_LENGTH = 140;
const assetName = z.string().trim().min(1).max(MAX_ASSET_NAME_LENGTH);
export const assetResponse = z.object({
  id: uuidParam,
  ownerId: uuidParam,
  mediaType: mediaTypeSchema,
  origin: assetOriginSchema,
  purpose: assetPurposeSchema,
  sourceRunId: uuidParam.nullable(),
  sourceSlotIndex: z.number().int().nonnegative().nullable(),
  contentType: z.string(),
  sizeBytes: z.number().int().nonnegative().nullable(),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
  durationMs: z.number().int().nonnegative().nullable(),
  name: z.string().nullable(),
  originalFileName: z.string().nullable(),
  thumbnailStatus: thumbnailStatusSchema,
  expiresAt: isoDateTime.nullable(),
  archivedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
});
export type AssetResponse = z.infer<typeof assetResponse>;
export const assetParams = z.object({ assetId: uuidParam });
export type AssetParams = z.infer<typeof assetParams>;
export const uploadAssetFields = z.object({
  purpose: uploadablePurposeSchema,
  name: assetName.nullable().optional(),
});
export type UploadAssetFields = z.infer<typeof uploadAssetFields>;
export const uploadAssetResponse = assetResponse;
export const listAssetsQuery = pageQuery.extend({
  mediaType: libraryMediaTypeSchema.optional(),
  origin: assetOriginSchema.optional(),
  purpose: assetPurposeSchema.optional(),
  mode: z.string().optional(),
  surface: z.string().optional(),
  since: isoDateTime.optional(),
});
export type ListAssetsQuery = z.infer<typeof listAssetsQuery>;
export const assetLibraryItemResponse = assetResponse.extend({
  mediaType: libraryMediaTypeSchema,
  mode: z.string().nullable(),
  surface: z.string().nullable(),
  subjectPersonaId: uuidParam.nullable(),
  previewUrl: z.string().nullable(),
});
export type AssetLibraryItemResponse = z.infer<typeof assetLibraryItemResponse>;
export const listAssetsResponse = pageOf(assetLibraryItemResponse);
export const getAssetResponse = assetResponse;
export const renameAssetBody = z.object({ name: assetName.nullable() });
export type RenameAssetBody = z.infer<typeof renameAssetBody>;
export const renameAssetResponse = assetResponse;
export const archiveAssetResponse = assetResponse;
export const getAssetContentQuery = z.object({ variant: deliveryVariantSchema.optional() });
export type GetAssetContentQuery = z.infer<typeof getAssetContentQuery>;
export const adminAssetParams = z.object({ id: uuidParam });
export type AdminAssetParams = z.infer<typeof adminAssetParams>;
export const adminArchiveAssetResponse = assetResponse;
export const adminListAssetsQuery = pageQuery.extend({
  ownerId: uuidParam.optional(),
  user: z.string().trim().min(1).max(200).optional(),
  mediaType: mediaTypeSchema.optional(),
  origin: assetOriginSchema.optional(),
  purpose: assetPurposeSchema.optional(),
  since: z.string().datetime({ offset: true }).optional(),
});
export type AdminListAssetsQuery = z.infer<typeof adminListAssetsQuery>;
export const adminAssetRowResponse = assetResponse.extend({
  userEmail: z.string().nullable(),
  objectKey: z.string(),
  previewUrl: z.string().nullable(),
});
export type AdminAssetRowResponse = z.infer<typeof adminAssetRowResponse>;
export const adminListAssetsResponse = pageOf(adminAssetRowResponse).extend({
  total: z.number().int().nonnegative(),
});
