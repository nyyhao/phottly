import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { archive, createUploadedAsset } from '../domain/asset';
import { makeFindUsableAssets } from './find-usable-assets';
import { inMemoryAssets } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const tx = {} as Transaction;
const now = new Date('2026-09-16T12:00:00Z');
function uploaded(id: string, overrides: Partial<Parameters<typeof createUploadedAsset>[0]> = {}) {
  return createUploadedAsset({
    id: id as AssetId,
    ownerId: owner,
    mediaType: 'image',
    purpose: 'face',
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
describe('findUsableAssets', () => {
  it('returns the mediaType and purpose of every owned, usable id', async () => {
    const assets = inMemoryAssets();
    const asset = uploaded('11111111-0000-4000-8000-000000000001');
    await assets.insert(tx, asset);
    const findUsableAssets = makeFindUsableAssets({ assets, clock: fixedClock(now) });
    expect(await findUsableAssets(owner, [asset.id])).toEqual([
      { id: asset.id, mediaType: 'image', purpose: 'face' },
    ]);
  });
  it('omits a foreign, archived or expired id, without throwing', async () => {
    const assets = inMemoryAssets();
    const theirs = uploaded('11111111-0000-4000-8000-000000000002', { ownerId: stranger });
    const archived = archive(uploaded('11111111-0000-4000-8000-000000000003'), now);
    const expired = uploaded('11111111-0000-4000-8000-000000000004', { expiresAt: new Date(now.getTime() - 1) });
    await assets.insert(tx, theirs);
    await assets.insert(tx, archived);
    await assets.insert(tx, expired);
    const findUsableAssets = makeFindUsableAssets({ assets, clock: fixedClock(now) });
    const missing = 'ffffffff-ffff-4fff-8fff-ffffffffffff' as AssetId;
    const result = await findUsableAssets(owner, [theirs.id, archived.id, expired.id, missing]);
    expect(result).toEqual([]);
  });
  it('returns an empty array for an empty id list without querying', async () => {
    const assets = inMemoryAssets();
    const findUsableAssets = makeFindUsableAssets({ assets, clock: fixedClock(now) });
    expect(await findUsableAssets(owner, [])).toEqual([]);
  });
});
