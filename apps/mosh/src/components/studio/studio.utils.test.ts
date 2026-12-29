import { describe, expect, it } from 'vitest';
import {
  getBrowserMediaDownloadUrl,
  getBrowserMediaThumbUrl,
  getBrowserMediaUrl,
  resolveStudioVideoPosterUrl,
} from './studio.utils';
const ASSET_ID = '0190a000-0000-7000-8000-000000000001';
const V1_ORIGINAL = `/api/v1/assets/${ASSET_ID}/content?variant=original`;
const V1_THUMB = `/api/v1/assets/${ASSET_ID}/content?variant=thumbnail`;
const LEGACY = `/api/influencer/media/${ASSET_ID}`;
describe('browser media URLs', () => {
  it('keeps a v1 original URL and switches it to the thumbnail for thumbs', () => {
    expect(getBrowserMediaUrl(V1_ORIGINAL)).toBe(V1_ORIGINAL);
    expect(getBrowserMediaThumbUrl(V1_ORIGINAL)).toBe(V1_THUMB);
  });
  it('serves legacy /api/influencer/media URLs from /api/v1', () => {
    expect(getBrowserMediaUrl(`${LEGACY}?redirect=true`)).toBe(V1_ORIGINAL);
    expect(getBrowserMediaThumbUrl(LEGACY, { width: 256 })).toBe(V1_THUMB);
    expect(getBrowserMediaDownloadUrl(LEGACY)).toBe(V1_ORIGINAL);
  });
  it('leaves other URLs untouched', () => {
    expect(getBrowserMediaUrl('https://cdn.example.com/a.png')).toBe('https://cdn.example.com/a.png');
    expect(getBrowserMediaDownloadUrl(V1_ORIGINAL)).toBe(V1_ORIGINAL);
  });
});
describe('resolveStudioVideoPosterUrl', () => {
  it('prefers a stored poster URL', () => {
    expect(resolveStudioVideoPosterUrl({ posterUrl: 'https://p/x.png' })).toBe('https://p/x.png');
  });
  it('uses the starting frame when the video has no dedicated poster', () => {
    expect(resolveStudioVideoPosterUrl({ startingFrameAssetId: ASSET_ID })).toBe(V1_ORIGINAL);
  });
  it('lets the browser show the video when the only reference is a subject ID', () => {
    expect(resolveStudioVideoPosterUrl({ avatarAssetId: ASSET_ID })).toBeNull();
    expect(resolveStudioVideoPosterUrl({})).toBeNull();
  });
});
