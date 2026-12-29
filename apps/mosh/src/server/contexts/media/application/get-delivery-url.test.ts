import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { archive, createUploadedAsset } from '../domain/asset';
import { buildThumbnailObjectKey } from '../domain/object-key';
import { makeGetDeliveryUrl } from './get-delivery-url';
import { inMemoryAssets, inMemoryBlobStore } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const assetId = '33333333-3333-4333-8333-333333333333' as AssetId;
const tx = {} as Transaction;
const now = new Date('2026-09-16T12:00:00Z');
const objectKey = `assets/${owner}/${assetId}.png`;
const owned: Actor = { kind: 'user', userId: owner, isAdmin: false };
function seededAsset(overrides: Partial<Parameters<typeof createUploadedAsset>[0]> = {}) {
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
    thumbnailStatus: 'ready',
    expiresAt: null,
    createdAt: now,
    ...overrides,
  });
}
async function setup(asset = seededAsset()) {
  const assets = inMemoryAssets();
  await assets.insert(tx, asset);
  const getDeliveryUrl = makeGetDeliveryUrl({ assets, blobStore: inMemoryBlobStore(), clock: fixedClock(now) });
  return { getDeliveryUrl };
}
describe('getDeliveryUrl', () => {
  it('signs the original by default', async () => {
    const { getDeliveryUrl } = await setup();
    const url = await getDeliveryUrl(owned, { assetId });
    expect(url).toContain(objectKey);
  });
  it('signs the thumbnail when ready and requested', async () => {
    const { getDeliveryUrl } = await setup();
    const url = await getDeliveryUrl(owned, { assetId, variant: 'thumbnail' });
    expect(url).toContain(buildThumbnailObjectKey(owner, assetId));
  });
  it('falls back to the original when a thumbnail was requested but never produced', async () => {
    const { getDeliveryUrl } = await setup(seededAsset({ thumbnailStatus: 'failed' }));
    const url = await getDeliveryUrl(owned, { assetId, variant: 'thumbnail' });
    expect(url).toContain(objectKey);
  });
  it('refuses someone else’s asset', async () => {
    const { getDeliveryUrl } = await setup();
    const strangerActor: Actor = { kind: 'user', userId: stranger, isAdmin: false };
    await expect(getDeliveryUrl(strangerActor, { assetId })).rejects.toMatchObject({
      code: 'media.asset_not_found',
    });
  });
  it('refuses an expired asset', async () => {
    const { getDeliveryUrl } = await setup(seededAsset({ expiresAt: new Date(now.getTime() - 1) }));
    await expect(getDeliveryUrl(owned, { assetId })).rejects.toMatchObject({ code: 'media.asset_not_found' });
  });
  it('refuses an archived asset', async () => {
    const { getDeliveryUrl } = await setup(archive(seededAsset(), now));
    await expect(getDeliveryUrl(owned, { assetId })).rejects.toMatchObject({ code: 'media.asset_not_found' });
  });
});
