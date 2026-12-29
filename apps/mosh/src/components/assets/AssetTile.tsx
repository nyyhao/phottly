'use client';
import { Clock, Play } from '@/components/mosh/icons';
import { Badge } from '@/components/mosh/badge';
import { toast } from '@/components/mosh/toast';
import { getAssetExpiry } from './asset-expiry';
import { FeedTile } from '@/components/studio/FeedTile';
import { resolveStudioVideoPosterUrl } from '@/components/studio/studio.utils';
import {
  assetTag,
  formatAssetSize,
  formatAssetTime,
  isFaceAsset,
  isVideoAsset,
  type LibraryAsset,
} from './asset-library';
export function AssetTile({
  asset,
  aspectClass,
  onOpen,
  onDelete,
  onReport,
}: {
  asset: LibraryAsset;
  aspectClass: string;
  onOpen: () => void;
  onDelete: () => Promise<void>;
  onReport: () => void;
}) {
  const video = isVideoAsset(asset);
  const expiry = getAssetExpiry(asset.expiresAt);
  const tag = assetTag(asset);
  const time = formatAssetTime(asset.createdAt);
  const size = formatAssetSize(asset.sizeBytes);
  const noun = video ? 'Video' : isFaceAsset(asset) ? 'Face' : 'Photo';
  const daysLeft = expiry.expiringSoon ? expiry.daysLeft : null;
  const deleteWithToast = async () => {
    try {
      await onDelete();
    } catch (error) {
      toast.error('Could not delete this file', {
        description: error instanceof Error ? error.message : undefined,
      });
      throw error;
    }
  };
  return (
    <FeedTile
      url={asset.url}
      previewUrl={asset.previewUrl}
      alt={time ? `${noun} from ${time}` : noun}
      isVideo={video}
      posterUrl={video ? resolveStudioVideoPosterUrl(asset.metadata) : null}
      expiresAt={asset.expiresAt}
      aspectClass={aspectClass}
      onClick={onOpen}
      onDelete={deleteWithToast}
      onReport={onReport}
      badges={
        tag || daysLeft !== null ? (
          <>
            {tag ? (
              <Badge variant="solid" size="sm">
                {tag === 'Video' ? <Play className="fill-current" /> : null}
                {tag}
              </Badge>
            ) : null}
            {daysLeft !== null ? (
              <Badge variant="pink" size="sm">
                <Clock />
                {daysLeft}d left
              </Badge>
            ) : null}
          </>
        ) : undefined
      }
      meta={time || size ? [time, size].filter(Boolean).join(' · ') : undefined}
    />
  );
}
