import type { Clock } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { isUsable } from '../domain/asset';
import type { AssetPurpose, MediaType } from '../domain/vocabulary';
import type { AssetRepository } from './ports';
export type UsableAsset = {
  readonly id: AssetId;
  readonly mediaType: MediaType;
  readonly purpose: AssetPurpose;
};
export type FindUsableAssetsDeps = {
  readonly assets: AssetRepository;
  readonly clock: Clock;
};
export const makeFindUsableAssets =
  (deps: FindUsableAssetsDeps) =>
  async (ownerId: UserId, assetIds: readonly AssetId[]): Promise<readonly UsableAsset[]> => {
    if (assetIds.length === 0) return [];
    const owned = await deps.assets.findManyOwnedById(ownerId, assetIds);
    const now = deps.clock.now();
    return owned
      .filter((asset) => isUsable(asset, now))
      .map((asset) => ({ id: asset.id, mediaType: asset.mediaType, purpose: asset.purpose }));
  };
