import type { Clock } from '@/server/kernel/application/ports';
import { buildThumbnailObjectKey } from '../domain/object-key';
import type { AssetRepository, BlobStore } from './ports';
const DEFAULT_BATCH_LIMIT = 200;
const DEFAULT_GRACE_MS = 24 * 60 * 60 * 1000;
export type ReapExpiredAssetsOptions = {
  readonly batchLimit?: number;
  readonly graceMs?: number;
};
export type ReapExpiredAssetsResult = {
  readonly scanned: number;
  readonly reaped: number;
  readonly retained: number;
  readonly failed: number;
};
export type ReapExpiredAssetsDeps = {
  readonly assets: AssetRepository;
  readonly blobStore: BlobStore;
  readonly clock: Clock;
};
export const makeReapExpiredAssets =
  (deps: ReapExpiredAssetsDeps) =>
  async (options: ReapExpiredAssetsOptions = {}): Promise<ReapExpiredAssetsResult> => {
    const cutoff = new Date(deps.clock.now().getTime() - (options.graceMs ?? DEFAULT_GRACE_MS));
    const batch = await deps.assets.findExpiredBatch(cutoff, options.batchLimit ?? DEFAULT_BATCH_LIMIT);
    let reaped = 0;
    let retained = 0;
    let failed = 0;
    for (const asset of batch) {
      try {
        await deps.blobStore.delete(asset.objectKey);
        if (asset.thumbnailStatus === 'ready') {
          await deps.blobStore.delete(buildThumbnailObjectKey(asset.ownerId, asset.id));
        }
        const outcome = await deps.assets.hardDelete(asset.id);
        if (outcome === 'referenced') retained += 1;
        else reaped += 1;
      } catch {
        failed += 1;
      }
    }
    return { scanned: batch.length, reaped, retained, failed };
  };
