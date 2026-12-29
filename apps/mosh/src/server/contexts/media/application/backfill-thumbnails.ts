import type { JobQueue, UnitOfWork } from '@/server/kernel/application/ports';
import { enqueueTask } from '@/server/kernel/application/tasks';
import { withThumbnailStatus, type Asset } from '../domain/asset';
import { buildThumbnailObjectKey } from '../domain/object-key';
import type { ThumbnailStatus } from '../domain/vocabulary';
import { tryGenerateThumbnail } from './generate-thumbnail';
import type { AssetRepository, BlobStore, ImageProcessor } from './ports';
import { MEDIA_TASKS } from './tasks';
export const DEFAULT_BACKFILL_BATCH_SIZE = 25;
export type BackfillThumbnailsCommand = {
  readonly cursor?: string | null;
  readonly batchSize?: number;
};
export type BackfillThumbnailsResult = {
  readonly processed: number;
  readonly ready: number;
  readonly failed: number;
  readonly nextCursor: string | null;
};
export type BackfillThumbnailsDeps = {
  readonly uow: UnitOfWork;
  readonly assets: AssetRepository;
  readonly blobStore: BlobStore;
  readonly imageProcessor: ImageProcessor;
  readonly queue: JobQueue;
};
export const makeBackfillThumbnails =
  (deps: BackfillThumbnailsDeps) =>
  async (command: BackfillThumbnailsCommand): Promise<BackfillThumbnailsResult> => {
    const batchSize = command.batchSize ?? DEFAULT_BACKFILL_BATCH_SIZE;
    const page = await deps.assets.findThumbnailBackfillBatch({
      cursor: command.cursor ?? undefined,
      limit: batchSize,
    });
    let ready = 0;
    let failed = 0;
    for (const asset of page.items) {
      const status = await backfillOne(deps, asset);
      if (status === 'ready') ready += 1;
      else failed += 1;
      await deps.uow.run((tx) => deps.assets.save(tx, withThumbnailStatus(asset, status)));
    }
    if (page.nextCursor !== null) {
      await deps.uow.run((tx) =>
        enqueueTask(deps.queue, tx, MEDIA_TASKS.backfillThumbnails, { cursor: page.nextCursor!, batchSize }),
      );
    }
    return { processed: page.items.length, ready, failed, nextCursor: page.nextCursor };
  };
async function backfillOne(
  deps: {
    readonly imageProcessor: ImageProcessor;
    readonly blobStore: BlobStore;
  },
  asset: Asset,
): Promise<ThumbnailStatus> {
  try {
    const bytes = await deps.blobStore.getBytes(asset.objectKey);
    return await tryGenerateThumbnail(deps, buildThumbnailObjectKey(asset.ownerId, asset.id), {
      bytes,
      contentType: asset.contentType,
    });
  } catch {
    return 'failed';
  }
}
