import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { createUploadedAsset } from '../domain/asset';
import { makeArchiveAssets } from './archive-assets';
import { inMemoryAssets } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const assetA = '33333333-3333-4333-8333-333333333333' as AssetId;
const assetB = '44444444-4444-4444-8444-444444444444' as AssetId;
const now = new Date('2026-09-16T12:00:00Z');
function seededAsset(id: AssetId) {
  return createUploadedAsset({
    id,
    ownerId: owner,
    mediaType: 'image',
    purpose: 'product',
    objectKey: `assets/${owner}/${id}.png`,
    contentType: 'image/png',
    sizeBytes: 100,
    width: 512,
    height: 512,
    name: null,
    originalFileName: 'photo.png',
    thumbnailStatus: 'none',
    expiresAt: null,
    createdAt: now,
  });
}
async function setup() {
  const assets = inMemoryAssets();
  await assets.insert({} as Transaction, seededAsset(assetA));
  await assets.insert({} as Transaction, seededAsset(assetB));
  const archiveAssets = makeArchiveAssets({ uow: immediateUnitOfWork(), assets, clock: fixedClock(now) });
  return { assets, archiveAssets };
}
describe('archiveAssets', () => {
  it('archives every given asset for its owner', async () => {
    const { assets, archiveAssets } = await setup();
    const owned: Actor = { kind: 'user', userId: owner, isAdmin: false };
    await archiveAssets(owned, owner, [assetA, assetB]);
    expect((await assets.findById(assetA))!.archivedAt).toEqual(now);
    expect((await assets.findById(assetB))!.archivedAt).toEqual(now);
  });
  it('runs inside a transaction the caller supplies, without opening its own', async () => {
    const { assets, archiveAssets } = await setup();
    const owned: Actor = { kind: 'user', userId: owner, isAdmin: false };
    const tx = {} as Transaction;
    await archiveAssets(owned, owner, [assetA], tx);
    expect((await assets.findById(assetA))!.archivedAt).toEqual(now);
  });
  it('is idempotent: an already-archived asset is left unchanged', async () => {
    const { assets, archiveAssets } = await setup();
    const owned: Actor = { kind: 'user', userId: owner, isAdmin: false };
    await archiveAssets(owned, owner, [assetA]);
    await archiveAssets(owned, owner, [assetA]);
    expect((await assets.findById(assetA))!.archivedAt).toEqual(now);
  });
  it('skips an id the owner does not hold, without archiving it', async () => {
    const { assets, archiveAssets } = await setup();
    const owned: Actor = { kind: 'user', userId: owner, isAdmin: false };
    const foreignId = '55555555-5555-4555-8555-555555555555' as AssetId;
    await archiveAssets(owned, owner, [foreignId]);
    expect(await assets.findById(assetA)).not.toBeNull();
  });
  it('does nothing for an empty list of assets', async () => {
    const { archiveAssets } = await setup();
    const owned: Actor = { kind: 'user', userId: owner, isAdmin: false };
    await expect(archiveAssets(owned, owner, [])).resolves.toBeUndefined();
  });
  it('trusts a system actor to archive for any owner', async () => {
    const { assets, archiveAssets } = await setup();
    await archiveAssets({ kind: 'system', name: 'generation' }, owner, [assetA]);
    expect((await assets.findById(assetA))!.archivedAt).toEqual(now);
  });
  it('lets an admin archive another owner’s assets', async () => {
    const { assets, archiveAssets } = await setup();
    const admin: Actor = { kind: 'user', userId: stranger, isAdmin: true };
    await archiveAssets(admin, owner, [assetA]);
    expect((await assets.findById(assetA))!.archivedAt).toEqual(now);
  });
  it('refuses a non-admin user acting for another owner', async () => {
    const { archiveAssets } = await setup();
    const strangerActor: Actor = { kind: 'user', userId: stranger, isAdmin: false };
    await expect(archiveAssets(strangerActor, owner, [assetA])).rejects.toMatchObject({
      code: 'media.asset_not_found',
    });
  });
});
