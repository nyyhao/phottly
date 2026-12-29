'use client';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Pencil,
  Play,
  Shuffle,
  type IconComponent as LucideIcon,
  Video as VideoIcon,
} from '@/components/mosh/icons';
import { IconButton } from '@/components/mosh/icon-button';
import { MediaTile } from '@/components/mosh/media-tile';
import { isAssetExpired } from '@/components/assets/asset-expiry';
import { getBrowserMediaThumbUrl, getBrowserMediaUrl } from './studio.utils';
import { LazyMediaImage } from './LazyMediaImage';
import { FeedTileActionMenu } from './FeedTileActionMenu';
import { MediaLoadingSkeleton } from './TimelineTiles';
export function FeedTile({
  url,
  previewUrl,
  alt = '',
  expiresAt,
  badges,
  meta,
  posterUrl,
  isVideo,
  aspectClass,
  onClick,
  onMakeVideo,
  onVary,
  onEdit,
  onUseAsBase,
  onUseInUgc,
  onRegen,
  isRegenerating,
  onDelete,
  isDeleting,
  onReport,
  onShowPrompt,
  onShowPayload,
  adminOverlay,
}: {
  url: string;
  previewUrl?: string | null;
  alt?: string;
  expiresAt?: string | null;
  badges?: ReactNode;
  meta?: ReactNode;
  posterUrl?: string | null;
  isVideo: boolean;
  aspectClass: string;
  onClick: () => void;
  onMakeVideo?: () => void;
  onVary?: () => void;
  onEdit?: () => void;
  onUseAsBase?: () => void;
  onUseInUgc?: () => void;
  onRegen?: () => void;
  isRegenerating?: boolean;
  onDelete?: () => void | Promise<void>;
  isDeleting?: boolean;
  onReport?: () => void;
  onShowPrompt?: () => void;
  onShowPayload?: () => void;
  adminOverlay?: ReactNode;
}) {
  const tileRef = useRef<HTMLDivElement | null>(null);
  const expired = isAssetExpired(expiresAt);
  const [previewFailed, setPreviewFailed] = useState<string | null>(null);
  const usePreview = Boolean(previewUrl) && previewFailed !== previewUrl;
  const imageSrc = usePreview ? previewUrl! : url;
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const imgLoaded = loadedUrl === imageSrc;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imgFailed = failedUrl === imageSrc;
  const [intersectedVideoUrl, setIntersectedVideoUrl] = useState<string | null>(!isVideo ? url : null);
  const browserUrl = useMemo(() => (url ? getBrowserMediaUrl(url) : ''), [url]);
  const browserPosterUrl = useMemo(() => (posterUrl ? getBrowserMediaThumbUrl(posterUrl) : ''), [posterUrl]);
  const hasPoster = Boolean(browserPosterUrl);
  const canPlayVideo = Boolean(browserUrl);
  const shouldLoadVideo =
    !isVideo ||
    intersectedVideoUrl === url ||
    (typeof window !== 'undefined' && typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (!isVideo || shouldLoadVideo || !canPlayVideo || hasPoster) return;
    const node = tileRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIntersectedVideoUrl(url);
          observer.disconnect();
        }
      },
      { rootMargin: '520px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [canPlayVideo, hasPoster, isVideo, shouldLoadVideo, url]);
  const media = isVideo ? (
    <div ref={tileRef} className="relative h-full w-full overflow-hidden">
      {hasPoster ? (
        <LazyMediaImage
          src={posterUrl!}
          alt=""
          thumb
          expiresAt={expiresAt}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}
      {shouldLoadVideo && canPlayVideo ? (
        <video
          src={browserUrl}
          poster={browserPosterUrl || undefined}
          controls
          playsInline
          preload="metadata"
          className="relative z-[1] h-full w-full object-cover"
        />
      ) : hasPoster ? (
        <button
          type="button"
          onClick={() => {
            if (canPlayVideo) {
              setIntersectedVideoUrl(url);
              return;
            }
            onClick();
          }}
          className="mosh-focus-inset absolute inset-0 z-[2] flex h-full w-full items-center justify-center bg-gradient-to-t from-mosh-ink/35 via-mosh-ink/10 to-mosh-ink/35"
          aria-label={canPlayVideo ? 'Play video' : 'Open video'}
        >
          <span
            aria-hidden
            className="inline-flex size-14 items-center justify-center rounded-full bg-mosh-primary text-mosh-primary-fg shadow-mosh-pop [&_svg:not([class*=size-])]:size-[22px]"
          >
            <Play className="ml-0.5 fill-current" />
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIntersectedVideoUrl(url)}
          className="mosh-focus-inset flex h-full w-full items-center justify-center bg-mosh-raised text-mosh-muted"
          aria-label="Load video"
        >
          <span className="flex items-center gap-2 text-[13px] font-semibold">
            <VideoIcon className="h-4 w-4" />
            video ready
          </span>
        </button>
      )}
    </div>
  ) : (
    <>
      <LazyMediaImage
        src={imageSrc}
        alt={alt}
        thumb={!usePreview}
        expiresAt={expiresAt}
        onLoad={() => setLoadedUrl(imageSrc)}
        onError={() => (usePreview ? setPreviewFailed(previewUrl!) : setFailedUrl(imageSrc))}
        className="size-full object-cover"
      />
      {!imgLoaded && !imgFailed && !expired && <MediaLoadingSkeleton />}
    </>
  );
  return (
    <MediaTile
      className={aspectClass}
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: isVideo ? '280px 498px' : '180px 320px',
      }}
      status={isVideo && expired ? 'failed' : 'ready'}
      failedTitle="Expired"
      failedMessage="No longer available"
      alt={alt}
      media={media}
      onOpen={isVideo || expired ? undefined : onClick}
      openLabel={alt ? `Open ${alt}` : 'Open image'}
      topStart={
        adminOverlay || badges ? (
          <>
            {adminOverlay}
            {badges}
          </>
        ) : undefined
      }
      topEnd={
        expired ? undefined : (
          <FeedTileActionMenu
            url={url}
            isVideo={isVideo}
            onUseAsBase={onUseAsBase}
            onUseInUgc={onUseInUgc}
            onRegen={onRegen}
            isRegenerating={isRegenerating}
            onDelete={onDelete}
            isDeleting={isDeleting}
            onReport={onReport}
            onShowPrompt={onShowPrompt}
            onShowPayload={onShowPayload}
          />
        )
      }
      bottomStart={
        !isVideo && (onMakeVideo || onVary || onEdit) ? (
          <div className="flex items-center gap-1.5 opacity-90 transition-opacity duration-200 motion-reduce:transition-none sm:opacity-0 sm:group-hover/tile:opacity-100 sm:group-focus-within/tile:opacity-100">
            {onMakeVideo && <TileAction label="Make video" icon={VideoIcon} onClick={onMakeVideo} />}
            {onVary && <TileAction label="Remix" icon={Shuffle} onClick={onVary} />}
            {onEdit && <TileAction label="Edit" icon={Pencil} onClick={onEdit} />}
          </div>
        ) : undefined
      }
      bottomEnd={
        meta ? (
          <span className="pointer-events-none text-[11px] font-semibold text-white/85 opacity-90 drop-shadow-[0_1px_2px_rgb(0_0_0/0.6)] transition-opacity duration-200 motion-reduce:transition-none sm:opacity-0 sm:group-hover/tile:opacity-100 sm:group-focus-within/tile:opacity-100">
            {meta}
          </span>
        ) : undefined
      }
    />
  );
}
function TileAction({ label, icon: Icon, onClick }: { label: string; icon: LucideIcon; onClick: () => void }) {
  return (
    <IconButton
      aria-label={label}
      title={label}
      variant="overlay"
      size="sm"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      <Icon />
    </IconButton>
  );
}
