import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { createUploadedAsset } from '../domain/asset';
import { makeGetStorageStats } from './get-storage-stats';
import { inMemoryAssets } from './testing/fakes';
const admin: Actor = { kind: 'user', userId: 'admin-1' as UserId, isAdmin: true };
const member: Actor = { kind: 'user', userId: 'member-1' as UserId, isAdmin: false };
describe('getStorageStats', () => {
  it('refuses a non-admin actor', async () => {
    const getStorageStats = makeGetStorageStats({ assets: inMemoryAssets() });
    await expect(getStorageStats(member)).rejects.toMatchObject({ code: 'media.admin_required' });
  });
  it('sums the count and bytes of every asset', async () => {
    const assets = inMemoryAssets();
    for (const [id, sizeBytes] of [
      ['asset-1', 100],
      ['asset-2', 250],
    ] as const) {
      await assets.insert(
        {} as never,
        createUploadedAsset({
          id: id as AssetId,
          ownerId: 'owner-1' as UserId,
          mediaType: 'image',
          purpose: 'reference',
          objectKey: `assets/owner-1/${id}.png`,
          contentType: 'image/png',
          sizeBytes,
          width: null,
          height: null,
          name: null,
          originalFileName: null,
          thumbnailStatus: 'none',
          expiresAt: null,
          createdAt: new Date('2026-01-01T00:00:00Z'),
        }),
      );
    }
    const getStorageStats = makeGetStorageStats({ assets });
    await expect(getStorageStats(admin)).resolves.toEqual({ count: 2, totalBytes: 350 });
  });
});
