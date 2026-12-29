import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import type { MediaType } from './vocabulary';
const MEDIA_PREFIX = 'assets';
const EXTENSION_BY_CONTENT_TYPE: Readonly<Record<string, string>> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'video/mp4': 'mp4',
  'application/json': 'json',
};
export function normalizeContentType(contentType: string): string {
  return contentType.split(';')[0]!.trim().toLowerCase();
}
export function extensionFor(contentType: string): string {
  return EXTENSION_BY_CONTENT_TYPE[normalizeContentType(contentType)] ?? 'bin';
}
export function buildObjectKey(ownerId: UserId, assetId: AssetId, contentType: string): string {
  return `${MEDIA_PREFIX}/${ownerId}/${assetId}.${extensionFor(contentType)}`;
}
export function buildThumbnailObjectKey(ownerId: UserId, assetId: AssetId): string {
  return `${MEDIA_PREFIX}/${ownerId}/${assetId}.thumb.webp`;
}
export function mediaTypeFor(contentType: string): MediaType {
  const normalized = normalizeContentType(contentType);
  if (normalized.startsWith('video/')) return 'video';
  if (normalized === 'application/json') return 'json';
  return 'image';
}
