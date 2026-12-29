import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { createUploadedAsset } from '../domain/asset';
import { makeGetStorageReconciliation } from './get-storage-reconciliation';
import { inMemoryAssets, inMemoryBlobStore } from './testing/fakes';
const admin: Actor = { kind: 'user', userId: 'admin-1' as UserId, isAdmin: true };
const member: Actor = { kind: 'user', userId: 'member-1' as UserId, isAdmin: false };
const ownerId = 'owner-1' as UserId;
function build() {
  const assets = inMemoryAssets();
  const blobStore = inMemoryBlobStore();
  const getStorageReconciliation = makeGetStorageReconciliation({ assets, blobStore });
  return { getStorageReconciliation, assets, blobStore };
}
describe('getStorageReconciliation', () => {
  it('refuses a non-admin actor', async () => {
    const { getStorageReconciliation } = build();
    await expect(getStorageReconciliation(member, { limit: 10 })).rejects.toMatchObject({
      code: 'media.admin_required',
    });
  });
  it('reports an asset whose object is missing from storage', async () => {
    const { getStorageReconciliation, assets } = build();
    const asset = createUploadedAsset({
      id: 'asset-1' as AssetId,
      ownerId,
      mediaType: 'image',
      purpose: 'reference',
      objectKey: 'assets/owner-1/asset-1.png',
      contentType: 'image/png',
      sizeBytes: 100,
      width: null,
      height: null,
      name: null,
      originalFileName: null,
      thumbnailStatus: 'none',
      expiresAt: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    });
    await assets.insert({} as never, asset);
    const page = await getStorageReconciliation(admin, { limit: 10 });
    expect(page.items).toEqual([
      {
        assetId: asset.id,
        ownerId,
        objectKey: asset.objectKey,
        objectFound: false,
        thumbnailExpected: false,
        thumbnailFound: null,
      },
    ]);
  });
  it('reports an asset whose object is present', async () => {
    const { getStorageReconciliation, assets, blobStore } = build();
    const asset = createUploadedAsset({
      id: 'asset-2' as AssetId,
      ownerId,
      mediaType: 'image',
      purpose: 'reference',
      objectKey: 'assets/owner-1/asset-2.png',
      contentType: 'image/png',
      sizeBytes: 100,
      width: null,
      height: null,
      name: null,
      originalFileName: null,
      thumbnailStatus: 'none',
      expiresAt: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    });
    await assets.insert({} as never, asset);
    await blobStore.put(asset.objectKey, new Uint8Array([1]), 'image/png');
    const page = await getStorageReconciliation(admin, { limit: 10 });
    expect(page.items[0]).toMatchObject({ objectFound: true });
  });
});
