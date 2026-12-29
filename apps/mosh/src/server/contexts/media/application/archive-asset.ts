import type { Actor, Clock, UnitOfWork } from '@/server/kernel/application/ports';
import type { AssetId } from '@/server/kernel/domain/brand';
import { archive, type Asset } from '../domain/asset';
import { buildThumbnailObjectKey } from '../domain/object-key';
import { mediaErrors } from './errors';
import type { AssetRepository, BlobStore } from './ports';
export type ArchiveAssetDeps = {
  readonly uow: UnitOfWork;
  readonly assets: AssetRepository;
  readonly blobStore: BlobStore;
  readonly clock: Clock;
};
export const makeArchiveAsset =
  (deps: ArchiveAssetDeps) =>
  async (actor: Actor, assetId: AssetId): Promise<Asset> => {
    if (actor.kind !== 'user') throw mediaErrors.actorNotUser();
    const asset = await deps.assets.findById(assetId);
    if (!asset) throw mediaErrors.assetNotFound();
    if (!actor.isAdmin && asset.ownerId !== actor.userId) throw mediaErrors.assetNotFound();
    if (asset.archivedAt !== null) return asset;
    const archived = archive(asset, deps.clock.now());
    await deps.uow.run((tx) => deps.assets.save(tx, archived));
    await deps.blobStore.delete(asset.objectKey).catch(() => {});
    if (asset.thumbnailStatus === 'ready') {
      await deps.blobStore.delete(buildThumbnailObjectKey(asset.ownerId, asset.id)).catch(() => {});
    }
    return archived;
  };
