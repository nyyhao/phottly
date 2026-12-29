import type { Page } from '@/server/kernel/application/cursor';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { buildThumbnailObjectKey } from '../domain/object-key';
import { mediaErrors } from './errors';
import type { AssetRepository, BlobStore } from './ports';
export type StorageReconciliationRow = {
  readonly assetId: AssetId;
  readonly ownerId: UserId;
  readonly objectKey: string;
  readonly objectFound: boolean;
  readonly thumbnailExpected: boolean;
  readonly thumbnailFound: boolean | null;
};
export type GetStorageReconciliationQuery = {
  readonly cursor?: string;
  readonly limit: number;
};
export type GetStorageReconciliationDeps = {
  readonly assets: AssetRepository;
  readonly blobStore: BlobStore;
};
export const makeGetStorageReconciliation =
  (deps: GetStorageReconciliationDeps) =>
  async (actor: Actor, query: GetStorageReconciliationQuery): Promise<Page<StorageReconciliationRow>> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw mediaErrors.adminRequired();
    const page = await deps.assets.listNonArchived(query);
    const items = await Promise.all(page.items.map((asset) => checkAsset(deps.blobStore, asset)));
    return { items, nextCursor: page.nextCursor };
  };
async function checkAsset(
  blobStore: BlobStore,
  asset: {
    readonly id: AssetId;
    readonly ownerId: UserId;
    readonly objectKey: string;
    readonly thumbnailStatus: string;
  },
): Promise<StorageReconciliationRow> {
  const thumbnailExpected = asset.thumbnailStatus === 'ready';
  const [objectHead, thumbnailHead] = await Promise.all([
    blobStore.head(asset.objectKey),
    thumbnailExpected ? blobStore.head(buildThumbnailObjectKey(asset.ownerId, asset.id)) : Promise.resolve(null),
  ]);
  return {
    assetId: asset.id,
    ownerId: asset.ownerId,
    objectKey: asset.objectKey,
    objectFound: objectHead !== null,
    thumbnailExpected,
    thumbnailFound: thumbnailExpected ? thumbnailHead !== null : null,
  };
}
