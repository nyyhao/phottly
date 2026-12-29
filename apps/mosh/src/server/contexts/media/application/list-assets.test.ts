import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { createUploadedAsset } from '../domain/asset';
import type { AssetLibraryItem } from './ports';
import { makeListAssets } from './list-assets';
import { inMemoryAssetLibrary, inMemoryBlobStore } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const now = new Date('2026-09-16T12:00:00Z');
const owned: Actor = { kind: 'user', userId: owner, isAdmin: false };
const clock = { now: () => now };
function build(items: readonly AssetLibraryItem[]) {
  return makeListAssets({ library: inMemoryAssetLibrary(items), blobStore: inMemoryBlobStore(), clock });
}
function libraryItem(id: string, overrides: Partial<AssetLibraryItem> = {}): AssetLibraryItem {
  return {
    ...createUploadedAsset({
      id: id as AssetId,
      ownerId: owner,
      mediaType: 'image',
      purpose: 'reference',
      objectKey: `assets/${owner}/${id}.webp`,
      contentType: 'image/webp',
      sizeBytes: 100,
      width: 512,
      height: 512,
      name: null,
      originalFileName: null,
      thumbnailStatus: 'ready',
      expiresAt: null,
      createdAt: now,
    }),
    mode: 'posts',
    surface: 'studio',
    subjectPersonaId: null,
    ...overrides,
  };
}
describe('listAssets', () => {
  it('lists the actor’s own library, filtered', async () => {
    const item = libraryItem('11111111-0000-4000-8000-000000000001', { mode: 'posts' });
    const other = libraryItem('11111111-0000-4000-8000-000000000002', { mode: 'viral' });
    const listAssets = build([item, other]);
    const page = await listAssets(owned, { mode: 'posts', limit: 10 });
    expect(page.items.map((candidate) => candidate.id)).toEqual([item.id]);
  });
  it('refuses a non-user actor', async () => {
    const listAssets = build([]);
    await expect(listAssets({ kind: 'system', name: 'test' }, { limit: 10 })).rejects.toMatchObject({
      code: 'media.actor_not_user',
    });
  });
  it('signs each row’s grid preview: the thumbnail, else an image’s original, never a bare video', async () => {
    const thumbed = libraryItem('11111111-0000-4000-8000-000000000003');
    const image = libraryItem('11111111-0000-4000-8000-000000000004', { thumbnailStatus: 'none' });
    const video = libraryItem('11111111-0000-4000-8000-000000000005', {
      thumbnailStatus: 'none',
      mediaType: 'video',
    });
    const page = await build([thumbed, image, video])(owned, { limit: 10 });
    const byId = new Map(page.items.map((item) => [item.id, item.previewUrl]));
    expect(byId.get(thumbed.id)).toContain('.thumb.webp');
    expect(byId.get(image.id)).toContain(image.objectKey);
    expect(byId.get(video.id)).toBeNull();
  });
  it('hands out the same URL for every request in the same hour, so browsers can cache it', async () => {
    const item = libraryItem('11111111-0000-4000-8000-000000000006');
    const at = (iso: string) =>
      makeListAssets({
        library: inMemoryAssetLibrary([item]),
        blobStore: inMemoryBlobStore(),
        clock: { now: () => new Date(iso) },
      })(owned, { limit: 10 }).then((page) => page.items[0]!.previewUrl);
    expect(await at('2026-09-16T12:05:00Z')).toBe(await at('2026-09-16T12:55:00Z'));
    expect(await at('2026-09-16T12:05:00Z')).not.toBe(await at('2026-09-16T13:05:00Z'));
    expect(await at('2026-09-16T12:05:00Z')).toContain('ttl=7200&signedAt=2026-09-16T12:00:00.000Z');
  });
});
