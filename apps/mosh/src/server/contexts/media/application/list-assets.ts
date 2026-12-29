import type { Page } from '@/server/kernel/application/cursor';
import type { Actor, Clock } from '@/server/kernel/application/ports';
import { previewObjectKey, signDeliveryUrl } from './delivery-url';
import { mediaErrors } from './errors';
import type { AssetLibraryFilter, AssetLibraryItem, AssetLibraryQueries, BlobStore } from './ports';
export type ListAssetsQuery = AssetLibraryFilter;
export type ListAssetsDeps = {
  readonly library: AssetLibraryQueries;
  readonly blobStore: BlobStore;
  readonly clock: Clock;
};
export type ListedAsset = AssetLibraryItem & {
  readonly previewUrl: string | null;
};
export const makeListAssets =
  (deps: ListAssetsDeps) =>
  async (actor: Actor, query: ListAssetsQuery): Promise<Page<ListedAsset>> => {
    if (actor.kind !== 'user') throw mediaErrors.actorNotUser();
    const page = await deps.library.list(actor.userId, query);
    const now = deps.clock.now();
    const items = await Promise.all(
      page.items.map(async (item) => {
        const key = previewObjectKey(item);
        return { ...item, previewUrl: key ? await signDeliveryUrl(deps.blobStore, key, now) : null };
      }),
    );
    return { ...page, items };
  };
