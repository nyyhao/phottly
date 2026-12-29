import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import {
  makePersonasAccountGuardsPort,
  makePersonasMediaAssetsPort,
  makePersonasRunsCleanupPort,
  makePersonasStudioActivityPort,
} from './personas';
const owner = 'owner-1' as UserId;
describe('makePersonasMediaAssetsPort', () => {
  it('uploads a face with a self-scoped, non-admin actor built from the owner id', async () => {
    const uploadAsset = vi.fn().mockResolvedValue({ id: 'asset-1' as AssetId });
    const port = makePersonasMediaAssetsPort({ uploadAsset, archiveAsset: vi.fn(), findUsableAssets: vi.fn() });
    const assetId = await port.uploadFace(owner, {
      bytes: new Uint8Array([1]),
      contentType: 'image/png',
      originalFileName: 'photo.png',
    });
    expect(assetId).toBe('asset-1');
    expect(uploadAsset).toHaveBeenCalledWith({ kind: 'user', userId: owner, isAdmin: false } satisfies Actor, {
      purpose: 'face',
      bytes: expect.any(Uint8Array),
      contentType: 'image/png',
      originalFileName: 'photo.png',
    });
  });
  it('archives with the same self-scoped actor and discards the result', async () => {
    const archiveAsset = vi.fn().mockResolvedValue({ id: 'asset-1' as AssetId });
    const port = makePersonasMediaAssetsPort({ uploadAsset: vi.fn(), archiveAsset, findUsableAssets: vi.fn() });
    await expect(port.archive(owner, 'asset-1' as AssetId)).resolves.toBeUndefined();
    expect(archiveAsset).toHaveBeenCalledWith({ kind: 'user', userId: owner, isAdmin: false }, 'asset-1');
  });
  it('reduces findUsableAssets to a set of just the ids', async () => {
    const findUsableAssets = vi.fn().mockResolvedValue([
      { id: 'asset-1' as AssetId, mediaType: 'image', purpose: 'face' },
      { id: 'asset-2' as AssetId, mediaType: 'image', purpose: 'face' },
    ]);
    const port = makePersonasMediaAssetsPort({ uploadAsset: vi.fn(), archiveAsset: vi.fn(), findUsableAssets });
    await expect(port.findUsable(owner, ['asset-1' as AssetId, 'asset-2' as AssetId])).resolves.toEqual(
      new Set(['asset-1', 'asset-2']),
    );
  });
});
describe('makePersonasStudioActivityPort and makePersonasRunsCleanupPort', () => {
  it('pass their one method straight through', () => {
    const latestActivity = vi.fn();
    expect(makePersonasStudioActivityPort({ latestActivity }).latestActivity).toBe(latestActivity);
    const deleteRunsForPersona = vi.fn();
    expect(makePersonasRunsCleanupPort({ deleteRunsForPersona }).deleteRunsForPersona).toBe(deleteRunsForPersona);
  });
});
describe('makePersonasAccountGuardsPort', () => {
  it('passes assertMayUploadFaces straight through', () => {
    const assertMayUploadFaces = vi.fn();
    expect(makePersonasAccountGuardsPort({ assertMayUploadFaces }).assertMayUploadFaces).toBe(
      assertMayUploadFaces,
    );
  });
});
