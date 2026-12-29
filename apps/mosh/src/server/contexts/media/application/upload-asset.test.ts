import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeUploadAsset } from './upload-asset';
import { fakeImageProcessor, fakeUploadModeration, inMemoryAssets, inMemoryBlobStore } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const admin: Actor = { kind: 'user', userId: '99999999-9999-4999-8999-999999999999' as UserId, isAdmin: true };
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
const system: Actor = { kind: 'system', name: 'test' };
function setup(options: Parameters<typeof fakeImageProcessor>[0] = {}) {
  const assets = inMemoryAssets();
  const blobStore = inMemoryBlobStore();
  const moderation = fakeUploadModeration();
  const uploadAsset = makeUploadAsset({
    uow: immediateUnitOfWork(),
    assets,
    blobStore,
    imageProcessor: fakeImageProcessor(options),
    moderation,
    clock: fixedClock('2026-09-16T12:00:00Z'),
    ids: sequentialIds(),
  });
  return { uploadAsset, assets, blobStore, moderation };
}
function command(overrides: Partial<Parameters<ReturnType<typeof setup>['uploadAsset']>[1]> = {}) {
  return {
    purpose: 'reference' as const,
    bytes: new Uint8Array([1, 2, 3]),
    contentType: 'image/png',
    originalFileName: 'photo.png',
    ...overrides,
  };
}
describe('uploadAsset', () => {
  it('stores the sanitized bytes, a thumbnail, and an insertable row', async () => {
    const { uploadAsset, assets, blobStore } = setup();
    const asset = await uploadAsset(user, command());
    expect(asset.ownerId).toBe(owner);
    expect(asset.origin).toBe('upload');
    expect(asset.purpose).toBe('reference');
    expect(asset.thumbnailStatus).toBe('ready');
    expect(asset.expiresAt).toEqual(new Date('2027-09-16T12:00:00Z'));
    expect(assets.all()).toEqual([asset]);
    expect(blobStore.objects.has(asset.objectKey)).toBe(true);
  });
  it('refuses a non-user actor', async () => {
    const { uploadAsset } = setup();
    await expect(uploadAsset(system, command())).rejects.toMatchObject({ code: 'media.actor_not_user' });
  });
  it('refuses an upload for the output purpose', async () => {
    const { uploadAsset } = setup();
    await expect(uploadAsset(user, command({ purpose: 'output' }))).rejects.toMatchObject({
      code: 'media.purpose_not_uploadable',
    });
  });
  it('refuses an unsupported content type before touching storage', async () => {
    const { uploadAsset, blobStore } = setup();
    await expect(uploadAsset(user, command({ contentType: 'image/gif' }))).rejects.toMatchObject({
      code: 'media.unsupported_content_type',
    });
    expect(blobStore.objects.size).toBe(0);
  });
  it('refuses a file over the purpose size limit', async () => {
    const { uploadAsset } = setup();
    await expect(uploadAsset(user, command({ bytes: new Uint8Array(21 * 1024 * 1024) }))).rejects.toMatchObject({
      code: 'media.file_too_large',
    });
  });
  it('refuses dimensions outside the purpose rule, measured after EXIF strip/rotate', async () => {
    const { uploadAsset } = setup({ dimensions: { width: 4, height: 4 } });
    await expect(uploadAsset(user, command())).rejects.toMatchObject({ code: 'media.image_dimensions_invalid' });
  });
  it('refuses bytes that do not decode as an image', async () => {
    const { uploadAsset } = setup({ dimensions: null });
    await expect(uploadAsset(user, command())).rejects.toMatchObject({ code: 'media.image_not_decodable' });
  });
  it('checks moderation before storing, and propagates a refusal', async () => {
    const assets = inMemoryAssets();
    const blobStore = inMemoryBlobStore();
    const moderation = fakeUploadModeration({ blocked: true });
    const uploadAsset = makeUploadAsset({
      uow: immediateUnitOfWork(),
      assets,
      blobStore,
      imageProcessor: fakeImageProcessor(),
      moderation,
      clock: fixedClock('2026-09-16T12:00:00Z'),
      ids: sequentialIds(),
    });
    await expect(uploadAsset(user, command())).rejects.toMatchObject({ code: 'moderation.upload_refused' });
    expect(moderation.checks).toEqual([{ ownerId: owner, purpose: 'reference' }]);
    expect(blobStore.objects.size).toBe(0);
    expect(assets.all()).toHaveLength(0);
  });
  it('keeps the asset usable when the thumbnail fails, marking it failed', async () => {
    const { uploadAsset } = setup({ failThumbnail: true });
    const asset = await uploadAsset(user, command());
    expect(asset.thumbnailStatus).toBe('failed');
  });
  it('cleans up any stored blobs when the database write fails', async () => {
    const assets = inMemoryAssets();
    assets.insert = async () => {
      throw new Error('db is down');
    };
    const blobStore = inMemoryBlobStore();
    const uploadAsset = makeUploadAsset({
      uow: immediateUnitOfWork(),
      assets,
      blobStore,
      imageProcessor: fakeImageProcessor(),
      moderation: fakeUploadModeration(),
      clock: fixedClock('2026-09-16T12:00:00Z'),
      ids: sequentialIds(),
    });
    await expect(uploadAsset(user, command())).rejects.toThrow('db is down');
    expect(blobStore.objects.size).toBe(0);
  });
  it('an admin actor uploads under its own id, not a target user (there is no impersonation here)', async () => {
    const { uploadAsset } = setup();
    const asset = await uploadAsset(admin, command());
    expect(asset.ownerId).toBe(admin.userId);
  });
});
