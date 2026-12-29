import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { archive, createUploadedAsset } from '../domain/asset';
import { makeListAdminAssets } from './list-admin-assets';
import { inMemoryAssets } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const other = '22222222-2222-4222-8222-222222222222' as UserId;
const admin: Actor = { kind: 'user', userId: owner, isAdmin: true };
const member: Actor = { kind: 'user', userId: owner, isAdmin: false };
const now = new Date('2026-09-16T12:00:00Z');
function seed(id: string, overrides: Partial<Parameters<typeof createUploadedAsset>[0]> = {}) {
  return createUploadedAsset({
    id: id as AssetId,
    ownerId: owner,
    mediaType: 'image',
    purpose: 'reference',
    objectKey: `assets/${owner}/${id}.png`,
    contentType: 'image/png',
    sizeBytes: 10,
    width: 100,
    height: 100,
    name: null,
    originalFileName: 'a.png',
    thumbnailStatus: 'none',
    expiresAt: null,
    createdAt: now,
    ...overrides,
  });
}
describe('listAdminAssets', () => {
  it('refuses a non-admin actor', async () => {
    const listAdminAssets = makeListAdminAssets({ assets: inMemoryAssets() });
    await expect(listAdminAssets(member, { limit: 10 })).rejects.toMatchObject({ code: 'media.admin_required' });
  });
  it('lists every owner’s assets, filterable by owner, media type and origin', async () => {
    const assets = inMemoryAssets();
    await assets.insert({} as Transaction, seed('33333333-3333-4333-8333-333333333333'));
    await assets.insert(
      {} as Transaction,
      seed('44444444-4444-4444-8444-444444444444', { ownerId: other, mediaType: 'video' }),
    );
    const listAdminAssets = makeListAdminAssets({ assets });
    const all = await listAdminAssets(admin, { limit: 10 });
    expect(all.items).toHaveLength(2);
    const byOwner = await listAdminAssets(admin, { limit: 10, ownerId: other });
    expect(byOwner.items.map((item) => item.ownerId)).toEqual([other]);
    const byMediaType = await listAdminAssets(admin, { limit: 10, mediaType: 'video' });
    expect(byMediaType.items).toHaveLength(1);
    const byOrigin = await listAdminAssets(admin, { limit: 10, origin: 'generation' });
    expect(byOrigin.items).toHaveLength(0);
  });
  it('excludes archived assets', async () => {
    const assets = inMemoryAssets();
    const id = '55555555-5555-4555-8555-555555555555' as AssetId;
    await assets.insert({} as Transaction, archive(seed(id), now));
    const listAdminAssets = makeListAdminAssets({ assets });
    await expect(listAdminAssets(admin, { limit: 10 }).then((page) => page.items)).resolves.toEqual([]);
  });
});
