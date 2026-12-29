import { describe, expect, it } from 'vitest';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeStoreGeneratedOutput } from './store-generated-output';
import { fakeImageProcessor, inMemoryAssets, inMemoryBlobStore } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const runId = '22222222-2222-4222-8222-222222222222' as RunId;
function setup(options: Parameters<typeof fakeImageProcessor>[0] = {}) {
  const assets = inMemoryAssets();
  const blobStore = inMemoryBlobStore();
  const storeGeneratedOutput = makeStoreGeneratedOutput({
    uow: immediateUnitOfWork(),
    assets,
    blobStore,
    imageProcessor: fakeImageProcessor(options),
    clock: fixedClock('2026-09-16T12:00:00Z'),
    ids: sequentialIds(),
  });
  return { storeGeneratedOutput, assets, blobStore };
}
function command(overrides: Partial<Parameters<ReturnType<typeof setup>['storeGeneratedOutput']>[0]> = {}) {
  return {
    ownerId: owner,
    runId,
    slotIndex: 0,
    mediaType: 'image' as const,
    content: { bytes: new Uint8Array([1, 2, 3]), contentType: 'image/webp' },
    ...overrides,
  };
}
describe('storeGeneratedOutput', () => {
  it('stores the output as origin generation, purpose output, tied to the run and slot', async () => {
    const { storeGeneratedOutput, assets } = setup();
    const assetId = await storeGeneratedOutput(command());
    const asset = assets.all().find((candidate) => candidate.id === assetId)!;
    expect(asset.origin).toBe('generation');
    expect(asset.purpose).toBe('output');
    expect(asset.sourceRunId).toBe(runId);
    expect(asset.sourceSlotIndex).toBe(0);
    expect(asset.thumbnailStatus).toBe('ready');
    expect(asset.expiresAt).toEqual(new Date('2027-09-16T12:00:00Z'));
  });
  it('generates no thumbnail for a video output', async () => {
    const { storeGeneratedOutput, assets } = setup();
    const assetId = await storeGeneratedOutput(
      command({ mediaType: 'video', content: { bytes: new Uint8Array([1]), contentType: 'video/mp4' } }),
    );
    expect(assets.all().find((asset) => asset.id === assetId)!.thumbnailStatus).toBe('none');
  });
  it('stores a json document as bytes only — no image metadata, no thumbnail, a .json object key', async () => {
    const { storeGeneratedOutput, assets, blobStore } = setup({ dimensions: { width: 1, height: 1 } });
    const bytes = new TextEncoder().encode('{"a":1}');
    const assetId = await storeGeneratedOutput(
      command({ mediaType: 'json', content: { bytes, contentType: 'application/json' } }),
    );
    const asset = assets.all().find((candidate) => candidate.id === assetId)!;
    expect(asset.mediaType).toBe('json');
    expect(asset.contentType).toBe('application/json');
    expect(asset.objectKey.endsWith('.json')).toBe(true);
    expect(asset.width).toBeNull();
    expect(asset.height).toBeNull();
    expect(asset.thumbnailStatus).toBe('none');
    expect(blobStore.objects.get(asset.objectKey)?.contentType).toBe('application/json');
  });
  it('is idempotent per (run, slot): a second call returns the first asset and stores nothing new', async () => {
    const { storeGeneratedOutput, assets, blobStore } = setup();
    const first = await storeGeneratedOutput(command());
    const objectCountAfterFirst = blobStore.objects.size;
    const second = await storeGeneratedOutput(command());
    expect(second).toBe(first);
    expect(assets.all()).toHaveLength(1);
    expect(blobStore.objects.size).toBe(objectCountAfterFirst);
  });
  it('different slots of the same run each get their own asset', async () => {
    const { storeGeneratedOutput, assets } = setup();
    const first = await storeGeneratedOutput(command({ slotIndex: 0 }));
    const second = await storeGeneratedOutput(command({ slotIndex: 1 }));
    expect(first).not.toBe(second);
    expect(assets.all()).toHaveLength(2);
  });
  it('falls back to the repository’s idempotent insert when a race slips past the pre-check', async () => {
    const assets = inMemoryAssets();
    const blobStore = inMemoryBlobStore();
    const storeGeneratedOutput = makeStoreGeneratedOutput({
      uow: immediateUnitOfWork(),
      assets,
      blobStore,
      imageProcessor: fakeImageProcessor(),
      clock: fixedClock('2026-09-16T12:00:00Z'),
      ids: sequentialIds(),
    });
    const winner = await storeGeneratedOutput(command());
    const originalFindBySourceSlot = assets.findBySourceSlot.bind(assets);
    assets.findBySourceSlot = async () => null;
    const loser = await storeGeneratedOutput(command());
    assets.findBySourceSlot = originalFindBySourceSlot;
    expect(loser).toBe(winner);
    expect(assets.all()).toHaveLength(1);
  });
});
