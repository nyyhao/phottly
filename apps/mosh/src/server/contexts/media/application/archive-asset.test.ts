import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { createUploadedAsset } from '../domain/asset';
import { buildThumbnailObjectKey } from '../domain/object-key';
import { makeArchiveAsset } from './archive-asset';
import { inMemoryAssets, inMemoryBlobStore } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const assetId = '33333333-3333-4333-8333-333333333333' as AssetId;
const tx = {} as Transaction;
const now = new Date('2026-09-16T12:00:00Z');
const objectKey = `assets/${owner}/${assetId}.png`;
const owned: Actor = { kind: 'user', userId: owner, isAdmin: false };
function seededAsset(thumbnailStatus: 'ready' | 'none' | 'failed' = 'ready') {
  return createUploadedAsset({
    id: assetId,
    ownerId: owner,
    mediaType: 'image',
    purpose: 'product',
    objectKey,
    contentType: 'image/png',
    sizeBytes: 100,
    width: 512,
    height: 512,
    name: null,
    originalFileName: 'photo.png',
    thumbnailStatus,
    expiresAt: null,
    createdAt: now,
  });
}
async function setup(thumbnailStatus: 'ready' | 'none' | 'failed' = 'ready') {
  const assets = inMemoryAssets();
  const blobStore = inMemoryBlobStore();
  const asset = seededAsset(thumbnailStatus);
  await assets.insert(tx, asset);
  await blobStore.put(objectKey, new Uint8Array([1]), 'image/png');
  if (thumbnailStatus === 'ready')
    await blobStore.put(buildThumbnailObjectKey(owner, assetId), new Uint8Array([1]), 'image/webp');
  const archiveAsset = makeArchiveAsset({ uow: immediateUnitOfWork(), assets, blobStore, clock: fixedClock(now) });
  return { assets, blobStore, archiveAsset };
}
describe('archiveAsset', () => {
  it('archives the row and deletes the blob and its thumbnail', async () => {
    const { assets, blobStore, archiveAsset } = await setup();
    const archived = await archiveAsset(owned, assetId);
    expect(archived.archivedAt).toEqual(now);
    expect((await assets.findById(assetId))!.archivedAt).toEqual(now);
    expect(blobStore.objects.has(objectKey)).toBe(false);
    expect(blobStore.objects.has(buildThumbnailObjectKey(owner, assetId))).toBe(false);
  });
  it('does not try to delete a thumbnail that was never generated', async () => {
    const { blobStore, archiveAsset } = await setup('failed');
    await archiveAsset(owned, assetId);
    expect(blobStore.objects.has(objectKey)).toBe(false);
  });
  it('is idempotent: archiving twice does not move the clock or touch storage again', async () => {
    const { assets, archiveAsset } = await setup();
    const first = await archiveAsset(owned, assetId);
    const second = await archiveAsset(owned, assetId);
    expect(second).toEqual(first);
    expect((await assets.findById(assetId))!.archivedAt).toEqual(now);
  });
  it('refuses to archive someone else’s asset', async () => {
    const { archiveAsset } = await setup();
    const strangerActor: Actor = { kind: 'user', userId: stranger, isAdmin: false };
    await expect(archiveAsset(strangerActor, assetId)).rejects.toMatchObject({ code: 'media.asset_not_found' });
  });
  it('lets an admin archive any owner’s asset', async () => {
    const { archiveAsset } = await setup();
    const admin: Actor = { kind: 'user', userId: stranger, isAdmin: true };
    const archived = await archiveAsset(admin, assetId);
    expect(archived.archivedAt).toEqual(now);
  });
});
