import type { Actor, Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { AssetId } from '@/server/kernel/domain/brand';
import { createUploadedAsset, type Asset } from '../domain/asset';
import { imageNotDecodable } from '../domain/errors';
import { buildObjectKey, buildThumbnailObjectKey, mediaTypeFor } from '../domain/object-key';
import { computeExpiresAt } from '../domain/retention';
import { assertImageDimensionsAllowed, assertUploadContentAllowed } from '../domain/upload-rules';
import { isUploadablePurpose, type AssetPurpose } from '../domain/vocabulary';
import { mediaErrors } from './errors';
import { tryGenerateThumbnail } from './generate-thumbnail';
import type { AssetRepository, BlobStore, ImageProcessor, UploadModerationPort } from './ports';
export type UploadAssetCommand = {
  readonly purpose: AssetPurpose;
  readonly bytes: Uint8Array;
  readonly contentType: string;
  readonly originalFileName: string | null;
  readonly name?: string | null;
};
export type UploadAssetDeps = {
  readonly uow: UnitOfWork;
  readonly assets: AssetRepository;
  readonly blobStore: BlobStore;
  readonly imageProcessor: ImageProcessor;
  readonly moderation: UploadModerationPort;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeUploadAsset =
  (deps: UploadAssetDeps) =>
  async (actor: Actor, command: UploadAssetCommand): Promise<Asset> => {
    if (actor.kind !== 'user') throw mediaErrors.actorNotUser();
    if (!isUploadablePurpose(command.purpose)) throw mediaErrors.purposeNotUploadable(command.purpose);
    const ownerId = actor.userId;
    assertUploadContentAllowed(command.purpose, {
      contentType: command.contentType,
      sizeBytes: command.bytes.byteLength,
    });
    const sanitized = await deps.imageProcessor.stripExifRotate(command.bytes, command.contentType);
    const dimensions = await deps.imageProcessor.metadata(sanitized.bytes);
    if (!dimensions) throw imageNotDecodable(command.purpose);
    assertImageDimensionsAllowed(command.purpose, dimensions);
    await deps.moderation.checkUpload({ ownerId, purpose: command.purpose, content: sanitized });
    const id = deps.ids.newId() as AssetId;
    const objectKey = buildObjectKey(ownerId, id, sanitized.contentType);
    await deps.blobStore.put(objectKey, sanitized.bytes, sanitized.contentType);
    const thumbnailStatus = await tryGenerateThumbnail(deps, buildThumbnailObjectKey(ownerId, id), sanitized);
    const now = deps.clock.now();
    const asset = createUploadedAsset({
      id,
      ownerId,
      mediaType: mediaTypeFor(sanitized.contentType),
      purpose: command.purpose,
      objectKey,
      contentType: sanitized.contentType,
      sizeBytes: sanitized.bytes.byteLength,
      width: dimensions.width,
      height: dimensions.height,
      name: command.name ?? null,
      originalFileName: command.originalFileName,
      thumbnailStatus,
      expiresAt: computeExpiresAt(command.purpose, 'upload', now),
      createdAt: now,
    });
    try {
      await deps.uow.run((tx) => deps.assets.insert(tx, asset));
    } catch (error) {
      await deps.blobStore.delete(objectKey).catch(() => {});
      if (thumbnailStatus === 'ready')
        await deps.blobStore.delete(buildThumbnailObjectKey(ownerId, id)).catch(() => {});
      throw error;
    }
    return asset;
  };
