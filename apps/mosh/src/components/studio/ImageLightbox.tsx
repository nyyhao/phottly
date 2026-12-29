'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ImageOff,
  Pencil,
  Shuffle,
  Star,
  Trash2,
  TriangleAlert,
  Video as VideoIcon,
  X,
} from '@/components/mosh/icons';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { IconButton } from '@/components/mosh/icon-button';
import { Spinner } from '@/components/mosh/spinner';
import type { AssetReportTarget } from './AssetReportDialog';
import { getBrowserMediaDownloadUrl } from './studio.utils';
export type LightboxMediaKind = 'image' | 'video';
export type LightboxDeleteTarget = {
  timelineItemId: string;
  itemType: 'photoshoot' | 'hook' | 'wall_text' | 'custom' | 'video' | 'avatar';
  recordId?: string | null;
};
export interface LightboxState {
  urls: string[];
  index: number;
  posterUrls?: (string | null)[];
  kinds?: LightboxMediaKind[];
  assetIds?: (string | null)[];
  deleteTarget?: LightboxDeleteTarget;
  reportTargets?: (AssetReportTarget | null)[];
}
interface ImageLightboxProps {
  state: LightboxState | null;
  alt?: string;
  onClose: () => void;
  onNavigate: (index: number) => void;
  onMakeVideo?: (params: { url: string; assetId: string | null }) => void;
  onVary?: (params: { url: string; assetId: string | null }) => void;
  onUseAsBase?: (params: { url: string; assetId: string | null }) => void;
  onEdit?: (params: { url: string; assetId: string | null }) => void;
  onReportAsset?: () => void;
  onDeletePhoto?: () => void | Promise<void>;
  isDeletingPhoto?: boolean;
}
export function ImageLightbox({
  state,
  alt,
  onClose,
  onNavigate,
  onMakeVideo,
  onVary,
  onUseAsBase,
  onEdit,
  onReportAsset,
  onDeletePhoto,
  isDeletingPhoto,
}: ImageLightboxProps) {
  const hasPrev = state ? state.index > 0 : false;
  const hasNext = state ? state.index < state.urls.length - 1 : false;
  const goPrev = useCallback(() => {
    if (state && state.index > 0) onNavigate(state.index - 1);
  }, [state, onNavigate]);
  const goNext = useCallback(() => {
    if (state && state.index < state.urls.length - 1) onNavigate(state.index + 1);
  }, [state, onNavigate]);
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
    },
    [onClose, goPrev, goNext],
  );
  useEffect(() => {
    if (!state) return;
    document.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [state, handleKeyDown]);
  const currentKind = useMemo<LightboxMediaKind>(() => {
    if (!state) return 'image';
    return state.kinds?.[state.index] ?? 'image';
  }, [state]);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const currentUrl = state ? state.urls[state.index] : null;
  const imgLoaded = loadedUrl === currentUrl;
  const mediaFailed = failedUrl === currentUrl;
  if (!state) return null;
  const src = state.urls[state.index];
  const posterSrc = state.posterUrls?.[state.index] ?? null;
  const showArrows = state.urls.length > 1;
  const downloadName = currentKind === 'video' ? 'video.mp4' : 'image.png';
  const currentAssetId = state.assetIds?.[state.index] ?? null;
  const canMakeVideo = currentKind !== 'video' && Boolean(onMakeVideo) && Boolean(src);
  const canVary = currentKind !== 'video' && Boolean(onVary) && Boolean(src) && Boolean(currentAssetId);
  const canEdit = currentKind !== 'video' && Boolean(onEdit) && Boolean(src) && Boolean(currentAssetId);
  const canUseAsBase = currentKind !== 'video' && Boolean(onUseAsBase) && Boolean(src) && Boolean(currentAssetId);
  const canReportAsset = Boolean(state.reportTargets?.[state.index]) && Boolean(onReportAsset);
  const canDeletePhoto = Boolean(state.deleteTarget) && Boolean(currentAssetId) && Boolean(onDeletePhoto);
  const overlay = (
    <div
      data-ground="ink"
      className="fixed inset-0 flex items-center justify-center bg-mosh-ink/95 backdrop-blur-[18px]"
      style={{ zIndex: 2147483600 }}
      onClick={onClose}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3"
        style={{
          paddingTop: 'max(0.625rem, env(safe-area-inset-top, 0px))',
          paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
          paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
        }}
      >
        <div className="pointer-events-auto flex items-center gap-2">
          {showArrows && (
            <Badge variant="soft" size="lg" className="h-11 px-3.5 text-[12px] normal-case tracking-[0.06em]">
              {state.index + 1} / {state.urls.length}
            </Badge>
          )}
        </div>
        <div className="pointer-events-auto flex items-center gap-2">
          {canDeletePhoto && (
            <IconButton
              aria-label="Delete"
              variant="overlay"
              size="md"
              loading={isDeletingPhoto}
              onClick={(e) => {
                e.stopPropagation();
                void onDeletePhoto?.();
              }}
            >
              <Trash2 />
            </IconButton>
          )}
          {canReportAsset && (
            <IconButton
              aria-label="Report asset"
              variant="overlay"
              size="md"
              onClick={(e) => {
                e.stopPropagation();
                onReportAsset?.();
              }}
            >
              <TriangleAlert />
            </IconButton>
          )}
          <IconButton aria-label="Download asset" variant="overlay" size="md" asChild>
            <a href={getBrowserMediaDownloadUrl(src)} download={downloadName} onClick={(e) => e.stopPropagation()}>
              <Download />
            </a>
          </IconButton>
          <IconButton
            aria-label="Close"
            variant="overlay"
            size="md"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
          >
            <X />
          </IconButton>
        </div>
      </div>

      {showArrows && (
        <IconButton
          aria-label="Previous"
          variant="overlay"
          size="lg"
          disabled={!hasPrev}
          className="absolute left-2 top-1/2 z-10 -translate-y-1/2 sm:left-4"
          onClick={(e) => {
            e.stopPropagation();
            goPrev();
          }}
        >
          <ChevronLeft />
        </IconButton>
      )}

      {showArrows && (
        <IconButton
          aria-label="Next"
          variant="overlay"
          size="lg"
          disabled={!hasNext}
          className="absolute right-2 top-1/2 z-10 -translate-y-1/2 sm:right-4"
          onClick={(e) => {
            e.stopPropagation();
            goNext();
          }}
        >
          <ChevronRight />
        </IconButton>
      )}

      <div
        className="relative flex h-full w-full items-center justify-center px-4 py-24 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        {currentKind === 'video' ? (
          <video
            key={src}
            src={src}
            poster={posterSrc ?? undefined}
            controls
            playsInline
            autoPlay
            onError={() => setFailedUrl(src)}
            className="max-h-full max-w-full rounded-mosh-lg bg-black object-contain shadow-2xl"
            style={{ opacity: mediaFailed ? 0 : 1 }}
          />
        ) : (
          <>
            <img
              key={src}
              src={src}
              alt={alt ?? 'Preview'}
              onLoad={() => {
                setLoadedUrl(src);
                setFailedUrl((prev) => (prev === src ? null : prev));
              }}
              onError={() => setFailedUrl(src)}
              className="max-h-full max-w-full rounded-mosh-lg object-contain shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)]"
              style={{ opacity: imgLoaded && !mediaFailed ? 1 : 0, transition: 'opacity 200ms ease' }}
            />
            {!imgLoaded && !mediaFailed && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center"
              >
                <Spinner size="lg" className="text-mosh-accent-text" />
              </span>
            )}
          </>
        )}
        {mediaFailed && (
          <div className="pointer-events-none absolute inset-0 z-[2] flex flex-col items-center justify-center gap-2 px-6 text-center">
            <ImageOff className="size-8 text-mosh-accent-text" />
            <p className="text-[13px] text-mosh-muted">
              Couldn&apos;t load this {currentKind === 'video' ? 'video' : 'image'}. It may still be processing —
              try reopening in a moment.
            </p>
          </div>
        )}
      </div>

      {(canMakeVideo || canVary || canEdit) && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 hidden justify-center gap-2 sm:flex"
          style={{
            paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))',
            paddingRight: 'max(0.75rem, env(safe-area-inset-right, 0px))',
            paddingLeft: 'max(0.75rem, env(safe-area-inset-left, 0px))',
          }}
        >
          {canMakeVideo && (
            <Button
              size="lg"
              className="pointer-events-auto"
              onClick={(e) => {
                e.stopPropagation();
                onMakeVideo?.({ url: src, assetId: currentAssetId });
                onClose();
              }}
            >
              <VideoIcon />
              Make video
            </Button>
          )}
          {canVary && (
            <Button
              size="lg"
              variant="soft"
              className="pointer-events-auto text-white hover:bg-white hover:text-mosh-ink"
              onClick={(e) => {
                e.stopPropagation();
                onVary?.({ url: src, assetId: currentAssetId });
                onClose();
              }}
            >
              <Shuffle />
              Remix
            </Button>
          )}
          {canUseAsBase && (
            <Button
              size="lg"
              variant="soft"
              className="pointer-events-auto text-white hover:bg-white hover:text-mosh-ink"
              onClick={(e) => {
                e.stopPropagation();
                onUseAsBase?.({ url: src, assetId: currentAssetId });
                onClose();
              }}
            >
              <Star />
              Use as base
            </Button>
          )}
          {canEdit && (
            <Button
              size="lg"
              variant="soft"
              className="pointer-events-auto text-white hover:bg-white hover:text-mosh-ink"
              onClick={(e) => {
                e.stopPropagation();
                onEdit?.({ url: src, assetId: currentAssetId });
                onClose();
              }}
            >
              <Pencil />
              Edit
            </Button>
          )}
        </div>
      )}
    </div>
  );
  return createPortal(overlay, document.body);
}
