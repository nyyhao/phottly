import { buildThumbnailObjectKey } from '../domain/object-key';
import type { Asset } from '../domain/asset';
import type { BlobStore } from './ports';
const DELIVERY_URL_WINDOW_SECONDS = 3600;
const DELIVERY_URL_TTL_SECONDS = 2 * DELIVERY_URL_WINDOW_SECONDS;
export const DELIVERY_REDIRECT_MAX_AGE_SECONDS = DELIVERY_URL_WINDOW_SECONDS;
const DELIVERY_CACHE_CONTROL = `private, max-age=${DELIVERY_URL_TTL_SECONDS}, immutable`;
export type DeliveryVariant = 'original' | 'thumbnail';
function windowStart(now: Date): Date {
  const windowMs = DELIVERY_URL_WINDOW_SECONDS * 1000;
  return new Date(Math.floor(now.getTime() / windowMs) * windowMs);
}
export function signDeliveryUrl(blobStore: BlobStore, key: string, now: Date): Promise<string> {
  return blobStore.presignGet(key, DELIVERY_URL_TTL_SECONDS, {
    signedAt: windowStart(now),
    cacheControl: DELIVERY_CACHE_CONTROL,
  });
}
export function deliveryObjectKey(asset: Asset, variant: DeliveryVariant = 'original'): string {
  return variant === 'thumbnail' && asset.thumbnailStatus === 'ready'
    ? buildThumbnailObjectKey(asset.ownerId, asset.id)
    : asset.objectKey;
}
export function previewObjectKey(asset: Asset): string | null {
  if (asset.thumbnailStatus === 'ready') return buildThumbnailObjectKey(asset.ownerId, asset.id);
  return asset.mediaType === 'image' ? asset.objectKey : null;
}
