import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { archive, createUploadedAsset } from '../domain/asset';
import { makeListDeliveryUrls } from './list-delivery-urls';
import { inMemoryAssets, inMemoryBlobStore } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const tx = {} as Transaction;
const now = new Date('2026-09-16T12:00:00Z');
function uploaded(id: string, overrides: Partial<Parameters<typeof createUploadedAsset>[0]> = {}) {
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
    originalFileName: 'photo.png',
    thumbnailStatus: 'ready',
    expiresAt: null,
    createdAt: now,
    ...overrides,
  });
}
async function setup() {
  const assets = inMemoryAssets();
  const listDeliveryUrls = makeListDeliveryUrls({
    assets,
    blobStore: inMemoryBlobStore(),
    clock: fixedClock(now),
  });
  return { assets, listDeliveryUrls };
}
describe('listDeliveryUrls', () => {
  it('signs every owned, usable asset in one batch', async () => {
    const { assets, listDeliveryUrls } = await setup();
    const a = uploaded('11111111-0000-4000-8000-000000000001');
    const b = uploaded('11111111-0000-4000-8000-000000000002');
    await assets.insert(tx, a);
    await assets.insert(tx, b);
    const urls = await listDeliveryUrls(owner, [a.id, b.id]);
    expect(urls.size).toBe(2);
    expect(urls.get(a.id)).toContain(a.objectKey);
    expect(urls.get(b.id)).toContain(b.objectKey);
  });
  it('omits an id that belongs to someone else', async () => {
    const { assets, listDeliveryUrls } = await setup();
    const theirs = uploaded('11111111-0000-4000-8000-000000000003', { ownerId: stranger });
    await assets.insert(tx, theirs);
    const urls = await listDeliveryUrls(owner, [theirs.id]);
    expect(urls.size).toBe(0);
  });
  it('omits an archived asset', async () => {
    const { assets, listDeliveryUrls } = await setup();
    const archived = archive(uploaded('11111111-0000-4000-8000-000000000004'), now);
    await assets.insert(tx, archived);
    const urls = await listDeliveryUrls(owner, [archived.id]);
    expect(urls.size).toBe(0);
  });
  it('returns an empty map for no ids without touching the repository', async () => {
    const { listDeliveryUrls } = await setup();
    expect((await listDeliveryUrls(owner, [])).size).toBe(0);
  });
});
