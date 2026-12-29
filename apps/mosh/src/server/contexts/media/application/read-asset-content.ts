import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId } from '@/server/kernel/domain/brand';
import { mediaErrors } from './errors';
import type { AssetRepository, BlobStore } from './ports';
export type AssetContent = {
  readonly bytes: Uint8Array;
  readonly contentType: string;
};
export type ReadAssetContentDeps = {
  readonly assets: AssetRepository;
  readonly blobStore: BlobStore;
};
export const makeReadAssetContent =
  (deps: ReadAssetContentDeps) =>
  async (actor: Actor, assetId: AssetId): Promise<AssetContent> => {
    if (actor.kind !== 'user') throw mediaErrors.actorNotUser();
    const asset = await deps.assets.findById(assetId);
    if (!asset) throw mediaErrors.assetNotFound();
    if (!actor.isAdmin && (asset.ownerId !== actor.userId || asset.archivedAt !== null))
      throw mediaErrors.assetNotFound();
    const bytes = await deps.blobStore.getBytes(asset.objectKey);
    return { bytes, contentType: asset.contentType };
  };
