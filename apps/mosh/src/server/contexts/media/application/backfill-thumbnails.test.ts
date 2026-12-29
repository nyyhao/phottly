import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork, recordingJobQueue } from '@/server/kernel/testing/fakes';
import { createUploadedAsset } from '../domain/asset';
import { buildThumbnailObjectKey } from '../domain/object-key';
import { makeBackfillThumbnails } from './backfill-thumbnails';
import { MEDIA_TASKS } from './tasks';
import { fakeImageProcessor, inMemoryAssets, inMemoryBlobStore } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const now = new Date('2026-09-16T12:00:00Z');
function migratedAsset(id: string, offsetMs: number) {
  return createUploadedAsset({
    id: id as AssetId,
    ownerId: owner,
    mediaType: 'image',
    purpose: 'reference',
    objectKey: `assets/${owner}/${id}.png`,
    contentType: 'image/png',
    sizeBytes: 100,
    width: 512,
    height: 512,
    name: null,
    originalFileName: null,
    thumbnailStatus: 'none',
    expiresAt: null,
    createdAt: new Date(now.getTime() + offsetMs),
  });
}
async function setup(options: {
  seed: ReturnType<typeof migratedAsset>[];
  failThumbnail?: boolean;
  skipBlob?: AssetId;
}) {
  const assets = inMemoryAssets();
  const blobStore = inMemoryBlobStore();
  const tx = {} as Transaction;
  for (const asset of options.seed) {
    await assets.insert(tx, asset);
    if (asset.id !== options.skipBlob)
      await blobStore.put(asset.objectKey, new Uint8Array([1, 2, 3]), asset.contentType);
  }
  const queue = recordingJobQueue();
  const backfillThumbnails = makeBackfillThumbnails({
    uow: immediateUnitOfWork(),
    assets,
    blobStore,
    imageProcessor: fakeImageProcessor({ failThumbnail: options.failThumbnail }),
    queue,
  });
  return { assets, blobStore, queue, backfillThumbnails };
}
describe('backfillThumbnails', () => {
  it('generates and stores a thumbnail for every none-status asset in the batch, oldest first', async () => {
    const a = migratedAsset('11111111-0000-4000-8000-000000000001', 0);
    const b = migratedAsset('11111111-0000-4000-8000-000000000002', 1000);
    const { assets, blobStore, backfillThumbnails } = await setup({ seed: [a, b] });
    const result = await backfillThumbnails({});
    expect(result).toEqual({ processed: 2, ready: 2, failed: 0, nextCursor: null });
    expect((await assets.findById(a.id))!.thumbnailStatus).toBe('ready');
    expect((await assets.findById(b.id))!.thumbnailStatus).toBe('ready');
    expect(blobStore.objects.has(buildThumbnailObjectKey(owner, a.id))).toBe(true);
    expect(blobStore.objects.has(buildThumbnailObjectKey(owner, b.id))).toBe(true);
  });
  it('re-enqueues itself with the next cursor when the batch is full', async () => {
    const rows = [0, 1, 2].map((i) => migratedAsset(`11111111-0000-4000-8000-00000000001${i}`, i * 1000));
    const { queue, backfillThumbnails } = await setup({ seed: rows });
    const result = await backfillThumbnails({ batchSize: 2 });
    expect(result.processed).toBe(2);
    expect(result.nextCursor).not.toBeNull();
    expect(queue.jobs).toHaveLength(1);
    expect(queue.jobs[0]).toMatchObject({
      task: MEDIA_TASKS.backfillThumbnails.name,
      payload: { cursor: result.nextCursor, batchSize: 2 },
    });
  });
  it('does not re-enqueue once a batch finds nothing left to backfill', async () => {
    const { queue, backfillThumbnails } = await setup({ seed: [] });
    const result = await backfillThumbnails({});
    expect(result).toEqual({ processed: 0, ready: 0, failed: 0, nextCursor: null });
    expect(queue.jobs).toHaveLength(0);
  });
  it('marks a failed thumbnail generation as failed and keeps its status update', async () => {
    const asset = migratedAsset('11111111-0000-4000-8000-000000000020', 0);
    const { assets, backfillThumbnails } = await setup({ seed: [asset], failThumbnail: true });
    const result = await backfillThumbnails({});
    expect(result).toEqual({ processed: 1, ready: 0, failed: 1, nextCursor: null });
    expect((await assets.findById(asset.id))!.thumbnailStatus).toBe('failed');
  });
  it('marks an asset failed rather than throwing when its source blob cannot be read', async () => {
    const missing = migratedAsset('11111111-0000-4000-8000-000000000030', 0);
    const fine = migratedAsset('11111111-0000-4000-8000-000000000031', 1000);
    const { assets, backfillThumbnails } = await setup({ seed: [missing, fine], skipBlob: missing.id });
    const result = await backfillThumbnails({});
    expect(result).toEqual({ processed: 2, ready: 1, failed: 1, nextCursor: null });
    expect((await assets.findById(missing.id))!.thumbnailStatus).toBe('failed');
    expect((await assets.findById(fine.id))!.thumbnailStatus).toBe('ready');
  });
});
