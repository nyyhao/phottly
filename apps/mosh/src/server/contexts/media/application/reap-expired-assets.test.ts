import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { createUploadedAsset } from '../domain/asset';
import { buildThumbnailObjectKey } from '../domain/object-key';
import { makeReapExpiredAssets } from './reap-expired-assets';
import { inMemoryAssets, inMemoryBlobStore } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const now = new Date('2026-09-16T12:00:00Z');
const GRACE_MS = 24 * 60 * 60 * 1000;
function expiredAsset(id: string, overrides: Partial<Parameters<typeof createUploadedAsset>[0]> = {}) {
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
    thumbnailStatus: 'ready',
    expiresAt: new Date(now.getTime() - GRACE_MS - 60000),
    createdAt: new Date(now.getTime() - 400 * 24 * 60 * 60 * 1000),
    ...overrides,
  });
}
async function setup(
  assetsToSeed: ReturnType<typeof expiredAsset>[],
  options: {
    isReferenced?: (id: AssetId) => boolean;
  } = {},
) {
  const assets = inMemoryAssets(options);
  const blobStore = inMemoryBlobStore();
  const tx = {} as Transaction;
  for (const asset of assetsToSeed) {
    await assets.insert(tx, asset);
    await blobStore.put(asset.objectKey, new Uint8Array([1]), asset.contentType);
    if (asset.thumbnailStatus === 'ready') {
      await blobStore.put(buildThumbnailObjectKey(asset.ownerId, asset.id), new Uint8Array([1]), 'image/webp');
    }
  }
  const reapExpiredAssets = makeReapExpiredAssets({ assets, blobStore, clock: fixedClock(now) });
  return { assets, blobStore, reapExpiredAssets };
}
describe('reapExpiredAssets', () => {
  it('deletes the blob, its thumbnail, and hard-deletes the row', async () => {
    const asset = expiredAsset('11111111-0000-4000-8000-000000000001');
    const { assets, blobStore, reapExpiredAssets } = await setup([asset]);
    const result = await reapExpiredAssets();
    expect(result).toEqual({ scanned: 1, reaped: 1, retained: 0, failed: 0 });
    expect(await assets.findById(asset.id)).toBeNull();
    expect(blobStore.objects.has(asset.objectKey)).toBe(false);
    expect(blobStore.objects.has(buildThumbnailObjectKey(asset.ownerId, asset.id))).toBe(false);
  });
  it('leaves an asset inside the grace window alone', async () => {
    const notYet = expiredAsset('11111111-0000-4000-8000-000000000002', {
      expiresAt: new Date(now.getTime() - 1000),
    });
    const { assets, reapExpiredAssets } = await setup([notYet]);
    const result = await reapExpiredAssets();
    expect(result).toEqual({ scanned: 0, reaped: 0, retained: 0, failed: 0 });
    expect(await assets.findById(notYet.id)).not.toBeNull();
  });
  it('leaves an unexpired asset alone', async () => {
    const alive = expiredAsset('11111111-0000-4000-8000-000000000003', {
      expiresAt: new Date(now.getTime() + 1000000),
    });
    const { assets, reapExpiredAssets } = await setup([alive]);
    await reapExpiredAssets();
    expect(await assets.findById(alive.id)).not.toBeNull();
  });
  it('counts a persona-referenced asset as retained rather than failed, and does not delete it', async () => {
    const referenced = expiredAsset('11111111-0000-4000-8000-000000000004');
    const { assets, blobStore, reapExpiredAssets } = await setup([referenced], {
      isReferenced: (id) => id === referenced.id,
    });
    const result = await reapExpiredAssets();
    expect(result).toEqual({ scanned: 1, reaped: 0, retained: 1, failed: 0 });
    expect(await assets.findById(referenced.id)).not.toBeNull();
    expect(blobStore.objects.has(referenced.objectKey)).toBe(false);
  });
  it('keeps the batch going when one row throws unexpectedly', async () => {
    const bad = expiredAsset('11111111-0000-4000-8000-000000000005');
    const good = expiredAsset('11111111-0000-4000-8000-000000000006');
    const { assets, reapExpiredAssets } = await setup([bad, good]);
    const originalDelete = assets.hardDelete.bind(assets);
    assets.hardDelete = async (id: AssetId) => {
      if (id === bad.id) throw new Error('boom');
      return originalDelete(id);
    };
    const result = await reapExpiredAssets();
    expect(result).toEqual({ scanned: 2, reaped: 1, retained: 0, failed: 1 });
    expect(await assets.findById(good.id)).toBeNull();
    expect(await assets.findById(bad.id)).not.toBeNull();
  });
  it('is idempotent: reaping an already-gone row counts as reaped, not failed', async () => {
    const asset = expiredAsset('11111111-0000-4000-8000-000000000007');
    const { assets, reapExpiredAssets } = await setup([asset]);
    await assets.hardDelete(asset.id);
    const findExpiredBatchOriginal = assets.findExpiredBatch.bind(assets);
    assets.findExpiredBatch = async () => [asset];
    const result = await reapExpiredAssets();
    expect(result).toEqual({ scanned: 1, reaped: 1, retained: 0, failed: 0 });
    assets.findExpiredBatch = findExpiredBatchOriginal;
  });
  it('respects a smaller batch limit', async () => {
    const first = expiredAsset('11111111-0000-4000-8000-000000000008');
    const second = expiredAsset('11111111-0000-4000-8000-000000000009');
    const { reapExpiredAssets } = await setup([first, second]);
    const result = await reapExpiredAssets({ batchLimit: 1 });
    expect(result.scanned).toBe(1);
  });
});
