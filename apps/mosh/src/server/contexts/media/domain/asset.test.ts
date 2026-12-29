import { describe, expect, it } from 'vitest';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import {
  archive,
  createGeneratedAsset,
  createUploadedAsset,
  isExpired,
  isUsable,
  rename,
  withThumbnailStatus,
} from './asset';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const assetId = '22222222-2222-4222-8222-222222222222' as AssetId;
const runId = '33333333-3333-4333-8333-333333333333' as RunId;
const now = new Date('2026-09-16T12:00:00Z');
function uploaded(overrides: Partial<Parameters<typeof createUploadedAsset>[0]> = {}) {
  return createUploadedAsset({
    id: assetId,
    ownerId: owner,
    mediaType: 'image',
    purpose: 'reference',
    objectKey: `assets/${owner}/${assetId}.png`,
    contentType: 'image/png',
    sizeBytes: 1024,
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
describe('createUploadedAsset', () => {
  it('has no source run and origin upload', () => {
    const asset = uploaded();
    expect(asset.origin).toBe('upload');
    expect(asset.sourceRunId).toBeNull();
    expect(asset.sourceSlotIndex).toBeNull();
    expect(asset.archivedAt).toBeNull();
  });
  it('trims a given name and rejects a blank one', () => {
    expect(uploaded({ name: '  My photo  ' }).name).toBe('My photo');
    expect(() => uploaded({ name: '   ' })).toThrow(/blank/);
  });
  it('rejects a name over 140 characters', () => {
    expect(() => uploaded({ name: 'a'.repeat(141) })).toThrow(/140/);
  });
});
describe('createGeneratedAsset', () => {
  function generated(overrides: Partial<Parameters<typeof createGeneratedAsset>[0]> = {}) {
    return createGeneratedAsset({
      id: assetId,
      ownerId: owner,
      mediaType: 'image',
      sourceRunId: runId,
      sourceSlotIndex: 0,
      derivedFromAssetId: null,
      objectKey: `assets/${owner}/${assetId}.webp`,
      contentType: 'image/webp',
      sizeBytes: 2048,
      width: 1024,
      height: 1024,
      durationMs: null,
      thumbnailStatus: 'ready',
      expiresAt: null,
      createdAt: now,
      ...overrides,
    });
  }
  it('is always purpose output, origin generation, with a name-less row', () => {
    const asset = generated();
    expect(asset.purpose).toBe('output');
    expect(asset.origin).toBe('generation');
    expect(asset.name).toBeNull();
    expect(asset.sourceRunId).toBe(runId);
    expect(asset.sourceSlotIndex).toBe(0);
  });
  it('rejects a negative slot index', () => {
    expect(() => generated({ sourceSlotIndex: -1 })).toThrow(/negative/);
  });
});
describe('rename', () => {
  it('sets a trimmed name', () => {
    expect(rename(uploaded(), '  Vacation  ').name).toBe('Vacation');
  });
  it('clears the name with null', () => {
    expect(rename(uploaded({ name: 'Vacation' }), null).name).toBeNull();
  });
  it('rejects a blank name', () => {
    expect(() => rename(uploaded(), '   ')).toThrow(/blank/);
  });
});
describe('archive', () => {
  it('sets archivedAt the first time', () => {
    const archived = archive(uploaded(), now);
    expect(archived.archivedAt).toEqual(now);
  });
  it('is idempotent: archiving an archived asset does not move its clock', () => {
    const archivedOnce = archive(uploaded(), now);
    const later = new Date(now.getTime() + 60000);
    expect(archive(archivedOnce, later)).toBe(archivedOnce);
  });
});
describe('withThumbnailStatus', () => {
  it('sets the status and leaves everything else unchanged', () => {
    const asset = uploaded({ thumbnailStatus: 'none' });
    const updated = withThumbnailStatus(asset, 'ready');
    expect(updated.thumbnailStatus).toBe('ready');
    expect({ ...updated, thumbnailStatus: asset.thumbnailStatus }).toEqual(asset);
  });
});
describe('isExpired / isUsable', () => {
  it('an asset with no expiry never expires', () => {
    expect(isExpired(uploaded({ expiresAt: null }), now)).toBe(false);
  });
  it('is expired once its clock passes, usable before it', () => {
    const expiresAt = new Date(now.getTime() + 1000);
    const asset = uploaded({ expiresAt });
    expect(isExpired(asset, now)).toBe(false);
    expect(isExpired(asset, new Date(expiresAt.getTime() + 1))).toBe(true);
  });
  it('an archived asset is never usable, even before its expiry', () => {
    const asset = archive(uploaded({ expiresAt: new Date(now.getTime() + 100000) }), now);
    expect(isUsable(asset, now)).toBe(false);
  });
});
