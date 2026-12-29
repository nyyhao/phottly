import { describe, expect, it } from 'vitest';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import {
  buildObjectKey,
  buildThumbnailObjectKey,
  extensionFor,
  mediaTypeFor,
  normalizeContentType,
} from './object-key';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const assetId = '22222222-2222-4222-8222-222222222222' as AssetId;
describe('normalizeContentType', () => {
  it('lowercases and drops parameters', () => {
    expect(normalizeContentType('IMAGE/PNG; charset=binary')).toBe('image/png');
  });
});
describe('extensionFor', () => {
  it.each([
    ['image/png', 'png'],
    ['image/jpeg', 'jpg'],
    ['image/webp', 'webp'],
    ['image/avif', 'avif'],
    ['video/mp4', 'mp4'],
  ])('%s -> %s', (contentType, extension) => {
    expect(extensionFor(contentType)).toBe(extension);
  });
  it('falls back to bin for an unknown content type', () => {
    expect(extensionFor('application/octet-stream')).toBe('bin');
  });
});
describe('buildObjectKey', () => {
  it('is deterministic from owner, asset id and content type', () => {
    expect(buildObjectKey(owner, assetId, 'image/webp')).toBe(`assets/${owner}/${assetId}.webp`);
  });
});
describe('buildThumbnailObjectKey', () => {
  it('is a canonical webp key distinct from the original', () => {
    const thumb = buildThumbnailObjectKey(owner, assetId);
    expect(thumb).toBe(`assets/${owner}/${assetId}.thumb.webp`);
    expect(thumb).not.toBe(buildObjectKey(owner, assetId, 'image/webp'));
  });
});
describe('mediaTypeFor', () => {
  it('is video for video/mp4 and image for everything else uploadable', () => {
    expect(mediaTypeFor('video/mp4')).toBe('video');
    expect(mediaTypeFor('image/png')).toBe('image');
    expect(mediaTypeFor('image/webp')).toBe('image');
  });
});
