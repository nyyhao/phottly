import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { createUploadedAsset } from '../domain/asset';
import { makeRenameAsset } from './rename-asset';
import { inMemoryAssets } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const assetId = '33333333-3333-4333-8333-333333333333' as AssetId;
const tx = {} as Transaction;
const now = new Date('2026-09-16T12:00:00Z');
const owned: Actor = { kind: 'user', userId: owner, isAdmin: false };
function seededAsset() {
  return createUploadedAsset({
    id: assetId,
    ownerId: owner,
    mediaType: 'image',
    purpose: 'product',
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
  });
}
function setup() {
  const assets = inMemoryAssets();
  const renameAsset = makeRenameAsset({ uow: immediateUnitOfWork(), assets });
  return { assets, renameAsset };
}
describe('renameAsset', () => {
  it('renames the owner’s own asset', async () => {
    const { assets, renameAsset } = setup();
    await assets.insert(tx, seededAsset());
    const renamed = await renameAsset(owned, { assetId, name: '  Vacation  ' });
    expect(renamed.name).toBe('Vacation');
    expect((await assets.findById(assetId))!.name).toBe('Vacation');
  });
  it('clears the name with null', async () => {
    const { assets, renameAsset } = setup();
    await assets.insert(tx, seededAsset());
    const renamed = await renameAsset(owned, { assetId, name: null });
    expect(renamed.name).toBeNull();
  });
  it('refuses to rename someone else’s asset', async () => {
    const { assets, renameAsset } = setup();
    await assets.insert(tx, seededAsset());
    const strangerActor: Actor = { kind: 'user', userId: stranger, isAdmin: false };
    await expect(renameAsset(strangerActor, { assetId, name: 'Mine now' })).rejects.toMatchObject({
      code: 'media.asset_not_found',
    });
  });
  it('rejects a blank name', async () => {
    const { assets, renameAsset } = setup();
    await assets.insert(tx, seededAsset());
    await expect(renameAsset(owned, { assetId, name: '   ' })).rejects.toMatchObject({
      code: 'media.invalid_asset',
    });
  });
});
