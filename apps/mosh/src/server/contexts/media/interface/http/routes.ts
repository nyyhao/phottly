import { z, type ZodType } from 'zod';
import {
  adminAssetParams,
  adminListAssetsQuery,
  assetParams,
  getAssetContentQuery,
  listAssetsQuery,
  renameAssetBody,
  uploadAssetFields,
  type AssetLibraryItemResponse,
  type AssetResponse,
} from '@/contracts/media';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import type { createRouteFactory } from '@/server/kernel/interface/http/route';
import type { makeArchiveAsset } from '../../application/archive-asset';
import type { makeGetAsset } from '../../application/get-asset';
import { DELIVERY_REDIRECT_MAX_AGE_SECONDS } from '../../application/delivery-url';
import type { makeGetDeliveryUrl } from '../../application/get-delivery-url';
import type { makeListAdminAssets } from '../../application/list-admin-assets';
import type { makeListAssets } from '../../application/list-assets';
import type { ListedAsset } from '../../application/list-assets';
import type { makeRenameAsset } from '../../application/rename-asset';
import type { makeUploadAsset } from '../../application/upload-asset';
import type { Asset } from '../../domain/asset';
import { UPLOAD_RULES } from '../../domain/upload-rules';
export type MediaHttpUseCases = {
  readonly uploadAsset: ReturnType<typeof makeUploadAsset>;
  readonly getAsset: ReturnType<typeof makeGetAsset>;
  readonly listAssets: ReturnType<typeof makeListAssets>;
  readonly getDeliveryUrl: ReturnType<typeof makeGetDeliveryUrl>;
  readonly renameAsset: ReturnType<typeof makeRenameAsset>;
  readonly archiveAsset: ReturnType<typeof makeArchiveAsset>;
  readonly listAdminAssets: ReturnType<typeof makeListAdminAssets>;
};
type DefineRoute = ReturnType<typeof createRouteFactory>;
const MAX_UPLOAD_BYTES = Math.max(...Object.values(UPLOAD_RULES).map((rule) => rule.maxSizeBytes));
export function createMediaRoutes(defineRoute: DefineRoute, getUseCases: () => MediaHttpUseCases) {
  return {
    uploadAsset: defineRoute({
      access: 'user',
      successStatus: 201,
      rateLimit: { bucket: 'uploads', by: 'ip' },
      async handle({ actor, request }) {
        const { file, fields } = await readUploadForm(request, uploadAssetFields);
        const asset = await getUseCases().uploadAsset(actor, {
          purpose: fields.purpose,
          bytes: new Uint8Array(await file.arrayBuffer()),
          contentType: file.type,
          originalFileName: file.name || null,
          name: fields.name ?? null,
        });
        return toAssetResponse(asset);
      },
    }),
    listAssets: defineRoute({
      access: 'user',
      query: listAssetsQuery,
      async handle({ actor, query }) {
        const page = await getUseCases().listAssets(actor, {
          ...query,
          since: query.since ? new Date(query.since) : undefined,
        });
        return { items: page.items.map(toAssetLibraryItemResponse), nextCursor: page.nextCursor };
      },
    }),
    getAsset: defineRoute({
      access: 'user',
      params: assetParams,
      async handle({ actor, params }) {
        return toAssetResponse(await getUseCases().getAsset(actor, params.assetId as AssetId));
      },
    }),
    renameAsset: defineRoute({
      access: 'user',
      params: assetParams,
      body: renameAssetBody,
      async handle({ actor, params, body }) {
        return toAssetResponse(
          await getUseCases().renameAsset(actor, { assetId: params.assetId as AssetId, name: body.name }),
        );
      },
    }),
    archiveAsset: defineRoute({
      access: 'user',
      params: assetParams,
      async handle({ actor, params }) {
        return toAssetResponse(await getUseCases().archiveAsset(actor, params.assetId as AssetId));
      },
    }),
    getAssetContent: defineRoute({
      access: 'user',
      params: assetParams,
      query: getAssetContentQuery,
      async handle({ actor, params, query }) {
        const url = await getUseCases().getDeliveryUrl(actor, {
          assetId: params.assetId as AssetId,
          variant: query.variant,
        });
        return new Response(null, {
          status: 302,
          headers: { Location: url, 'Cache-Control': `private, max-age=${DELIVERY_REDIRECT_MAX_AGE_SECONDS}` },
        });
      },
    }),
    adminArchiveAsset: defineRoute({
      access: 'admin',
      params: adminAssetParams,
      async handle({ actor, params }) {
        return toAssetResponse(await getUseCases().archiveAsset(actor, params.id as AssetId));
      },
    }),
    adminListAssets: defineRoute({
      access: 'admin',
      query: adminListAssetsQuery,
      async handle({ actor, query }) {
        const page = await getUseCases().listAdminAssets(actor, {
          ...query,
          ownerId: query.ownerId as UserId | undefined,
          since: query.since === undefined ? undefined : new Date(query.since),
        });
        return { items: page.items.map(toAssetResponse), nextCursor: page.nextCursor };
      },
    }),
  };
}
async function readUploadForm<Fields>(
  request: Request,
  fieldsSchema: ZodType<Fields>,
): Promise<{
  file: File;
  fields: Fields;
}> {
  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (contentLength > MAX_UPLOAD_BYTES) {
    throw new AppError('invalid', 'media.upload_too_large', 'This file is too large to upload.', {
      details: { maxBytes: MAX_UPLOAD_BYTES },
    });
  }
  const form = await request.formData();
  const file = form.get('file');
  if (!(file instanceof File)) throw new AppError('invalid', 'media.file_missing', 'Choose a file to upload.');
  const rest: Record<string, unknown> = {};
  for (const key of form.keys()) {
    if (key === 'file') continue;
    rest[key] = form.get(key);
  }
  const parsed = fieldsSchema.safeParse(rest);
  if (!parsed.success) {
    throw new AppError('invalid', 'kernel.invalid_body', 'Some of the information sent was not valid.', {
      details: { issues: z.treeifyError(parsed.error) },
    });
  }
  return { file, fields: parsed.data };
}
export function toAssetResponse(asset: Asset): AssetResponse {
  return {
    id: asset.id,
    ownerId: asset.ownerId,
    mediaType: asset.mediaType,
    origin: asset.origin,
    purpose: asset.purpose,
    sourceRunId: asset.sourceRunId,
    sourceSlotIndex: asset.sourceSlotIndex,
    contentType: asset.contentType,
    sizeBytes: asset.sizeBytes,
    width: asset.width,
    height: asset.height,
    durationMs: asset.durationMs,
    name: asset.name,
    originalFileName: asset.originalFileName,
    thumbnailStatus: asset.thumbnailStatus,
    expiresAt: asset.expiresAt?.toISOString() ?? null,
    archivedAt: asset.archivedAt?.toISOString() ?? null,
    createdAt: asset.createdAt.toISOString(),
  };
}
function toAssetLibraryItemResponse(item: ListedAsset): AssetLibraryItemResponse {
  return {
    ...toAssetResponse(item),
    mediaType: item.mediaType as 'image' | 'video',
    mode: item.mode,
    surface: item.surface,
    subjectPersonaId: item.subjectPersonaId,
    previewUrl: item.previewUrl,
  };
}
