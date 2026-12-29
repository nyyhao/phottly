import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { archive, createGeneratedAsset, createUploadedAsset } from '../domain/asset';
import { makeIssueProviderReferenceUrls } from './issue-provider-reference-urls';
import { inMemoryAssets, inMemoryBlobStore } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '22222222-2222-4222-8222-222222222222' as UserId;
const runId = '44444444-4444-4444-8444-444444444444' as RunId;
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
  const blobStore = inMemoryBlobStore();
  const issueProviderReferenceUrls = makeIssueProviderReferenceUrls({ assets, blobStore, clock: fixedClock(now) });
  return { assets, blobStore, issueProviderReferenceUrls };
}
describe('issueProviderReferenceUrls', () => {
  it('signs every owned, usable asset', async () => {
    const { assets, issueProviderReferenceUrls } = await setup();
    const a = uploaded('11111111-0000-4000-8000-000000000001');
    const b = uploaded('11111111-0000-4000-8000-000000000002');
    await assets.insert(tx, a);
    await assets.insert(tx, b);
    const urls = await issueProviderReferenceUrls(owner, [a.id, b.id]);
    expect(urls.size).toBe(2);
    expect(urls.get(a.id)).toContain(a.objectKey);
    expect(urls.get(b.id)).toContain(b.objectKey);
  });
  it('omits an id that belongs to someone else', async () => {
    const { assets, issueProviderReferenceUrls } = await setup();
    const theirs = uploaded('11111111-0000-4000-8000-000000000003', { ownerId: stranger });
    await assets.insert(tx, theirs);
    const urls = await issueProviderReferenceUrls(owner, [theirs.id]);
    expect(urls.size).toBe(0);
  });
  it('omits an archived asset', async () => {
    const { assets, issueProviderReferenceUrls } = await setup();
    const archived = archive(uploaded('11111111-0000-4000-8000-000000000004'), now);
    await assets.insert(tx, archived);
    const urls = await issueProviderReferenceUrls(owner, [archived.id]);
    expect(urls.size).toBe(0);
  });
  it('omits an expired asset', async () => {
    const { assets, issueProviderReferenceUrls } = await setup();
    const expired = uploaded('11111111-0000-4000-8000-000000000005', { expiresAt: new Date(now.getTime() - 1) });
    await assets.insert(tx, expired);
    const urls = await issueProviderReferenceUrls(owner, [expired.id]);
    expect(urls.size).toBe(0);
  });
  it('omits an unknown id', async () => {
    const { issueProviderReferenceUrls } = await setup();
    const urls = await issueProviderReferenceUrls(owner, ['ffffffff-ffff-4fff-8fff-ffffffffffff' as AssetId]);
    expect(urls.size).toBe(0);
  });
  it('signs a generated output too', async () => {
    const { assets, issueProviderReferenceUrls } = await setup();
    const output = createGeneratedAsset({
      id: '11111111-0000-4000-8000-000000000006' as AssetId,
      ownerId: owner,
      mediaType: 'image',
      sourceRunId: runId,
      sourceSlotIndex: 0,
      derivedFromAssetId: null,
      objectKey: `assets/${owner}/output.webp`,
      contentType: 'image/webp',
      sizeBytes: 10,
      width: 100,
      height: 100,
      durationMs: null,
      thumbnailStatus: 'ready',
      expiresAt: null,
      createdAt: now,
    });
    await assets.insert(tx, output);
    const urls = await issueProviderReferenceUrls(owner, [output.id]);
    expect(urls.get(output.id)).toContain(output.objectKey);
  });
});
