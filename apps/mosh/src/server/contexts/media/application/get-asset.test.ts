import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { archive, createUploadedAsset } from '../domain/asset';
import { makeGetAsset } from './get-asset';
import { inMemoryAssets } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const assetId = '33333333-3333-4333-8333-333333333333' as AssetId;
const tx = {} as Transaction;
const now = new Date('2026-09-16T12:00:00Z');
function seededAsset(overrides: Partial<Parameters<typeof createUploadedAsset>[0]> = {}) {
  return createUploadedAsset({
    id: assetId,
    ownerId: owner,
    mediaType: 'image',
    purpose: 'reference',
    objectKey: `assets/${owner}/${assetId}.png`,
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
describe('getAsset', () => {
  it('returns the owner’s own asset', async () => {
    const assets = inMemoryAssets();
    const asset = seededAsset();
    await assets.insert(tx, asset);
    const getAsset = makeGetAsset({ assets });
    const actor: Actor = { kind: 'user', userId: owner, isAdmin: false };
    expect(await getAsset(actor, assetId)).toEqual(asset);
  });
  it('refuses a non-user actor', async () => {
    const assets = inMemoryAssets();
    const getAsset = makeGetAsset({ assets });
    await expect(getAsset({ kind: 'system', name: 'test' }, assetId)).rejects.toMatchObject({
      code: 'media.actor_not_user',
    });
  });
  it('answers the same not-found for a missing id and for someone else’s asset', async () => {
    const assets = inMemoryAssets();
    await assets.insert(tx, seededAsset());
    const getAsset = makeGetAsset({ assets });
    const strangerActor: Actor = { kind: 'user', userId: stranger, isAdmin: false };
    await expect(getAsset(strangerActor, assetId)).rejects.toMatchObject({ code: 'media.asset_not_found' });
    await expect(getAsset(strangerActor, 'ffffffff-ffff-4fff-8fff-ffffffffffff' as AssetId)).rejects.toMatchObject(
      {
        code: 'media.asset_not_found',
      },
    );
  });
  it('treats an archived asset as not found for a non-admin owner', async () => {
    const assets = inMemoryAssets();
    await assets.insert(tx, archive(seededAsset(), now));
    const getAsset = makeGetAsset({ assets });
    const actor: Actor = { kind: 'user', userId: owner, isAdmin: false };
    await expect(getAsset(actor, assetId)).rejects.toMatchObject({ code: 'media.asset_not_found' });
  });
  it('lets an admin see any owner’s asset, archived or not', async () => {
    const assets = inMemoryAssets();
    await assets.insert(tx, archive(seededAsset(), now));
    const getAsset = makeGetAsset({ assets });
    const admin: Actor = { kind: 'user', userId: stranger, isAdmin: true };
    expect(await getAsset(admin, assetId)).toMatchObject({ id: assetId, archivedAt: now });
  });
});
