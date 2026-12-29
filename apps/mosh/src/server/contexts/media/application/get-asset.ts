import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId } from '@/server/kernel/domain/brand';
import type { Asset } from '../domain/asset';
import { mediaErrors } from './errors';
import type { AssetRepository } from './ports';
export type GetAssetDeps = {
  readonly assets: AssetRepository;
};
export const makeGetAsset =
  (deps: GetAssetDeps) =>
  async (actor: Actor, assetId: AssetId): Promise<Asset> => {
    if (actor.kind !== 'user') throw mediaErrors.actorNotUser();
    const asset = await deps.assets.findById(assetId);
    if (!asset) throw mediaErrors.assetNotFound();
    if (!actor.isAdmin && (asset.ownerId !== actor.userId || asset.archivedAt !== null))
      throw mediaErrors.assetNotFound();
    return asset;
  };
