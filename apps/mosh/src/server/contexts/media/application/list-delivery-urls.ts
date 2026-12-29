import type { Clock } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { isUsable } from '../domain/asset';
import { signDeliveryUrl } from './delivery-url';
import type { AssetRepository, BlobStore } from './ports';
export type ListDeliveryUrlsDeps = {
  readonly assets: AssetRepository;
  readonly blobStore: BlobStore;
  readonly clock: Clock;
};
export const makeListDeliveryUrls =
  (deps: ListDeliveryUrlsDeps) =>
  async (ownerId: UserId, assetIds: readonly AssetId[]): Promise<ReadonlyMap<AssetId, string>> => {
    if (assetIds.length === 0) return new Map();
    const owned = await deps.assets.findManyOwnedById(ownerId, assetIds);
    const now = deps.clock.now();
    const usable = owned.filter((asset) => isUsable(asset, now));
    const urls = await Promise.all(usable.map((asset) => signDeliveryUrl(deps.blobStore, asset.objectKey, now)));
    return new Map(usable.map((asset, index) => [asset.id, urls[index]!]));
  };
