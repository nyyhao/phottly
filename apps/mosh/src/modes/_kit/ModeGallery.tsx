'use client';
import { useCallback, useMemo, useState } from 'react';
import { Button } from '@/components/mosh/button';
import { Alert, AlertContent, AlertTitle } from '@/components/mosh/alert';
import { EmptyState } from '@/components/mosh/empty-state';
import type { DoodleKind } from '@/components/mosh/doodle';
import {
  MediaGrid,
  MediaGridFooter,
  MediaGridSkeleton,
  type MediaGridEntry,
} from '@/components/media-grid/MediaGrid';
import { FeedTile } from '@/components/studio/FeedTile';
import { ImageLightbox, type LightboxState } from '@/components/studio/ImageLightbox';
import { TimelineSkeletonTile } from '@/components/studio/TimelineTiles';
import { getBrowserMediaThumbUrl, getBrowserMediaUrl } from '@/components/studio/studio.utils';
import type { ModeFrame } from './use-mode-gallery';
export function ModeGallery({
  frames,
  status,
  hasMore,
  loadingMore,
  moreFailed = false,
  onLoadMore,
  onRetry,
  onDelete,
  scrollRoot = null,
  emptyTitle,
  emptyDescription,
  emptyDoodle,
  emptyAction,
}: {
  frames: ModeFrame[];
  status: 'loading' | 'ready' | 'error';
  hasMore: boolean;
  loadingMore: boolean;
  moreFailed?: boolean;
  onLoadMore: () => void;
  onRetry: () => void;
  onDelete: (frameId: string) => void | Promise<void>;
  emptyTitle: string;
  emptyDescription?: string;
  emptyDoodle: DoodleKind;
  emptyAction?: React.ReactNode;
  scrollRoot?: HTMLElement | null;
}) {
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const ready = useMemo(() => frames.filter((frame) => !frame.pending && frame.url), [frames]);
  const open = useCallback(
    (frameId: string) => {
      const index = ready.findIndex((frame) => frame.id === frameId);
      if (index < 0) return;
      setLightbox({
        urls: ready.map((frame) => getBrowserMediaUrl(frame.url)),
        index,
        kinds: ready.map((frame) => frame.mediaType),
        posterUrls: ready.map((frame) => (frame.posterUrl ? getBrowserMediaUrl(frame.posterUrl) : null)),
        assetIds: ready.map((frame) => frame.id),
      });
    },
    [ready],
  );
  const entries = frames.map((frame): MediaGridEntry => ({
    key: frame.id,
    ratio: frame.width && frame.height ? frame.width / frame.height : null,
    measure:
      frame.pending || !frame.url
        ? undefined
        : frame.mediaType === 'video'
          ? { src: getBrowserMediaUrl(frame.url), kind: 'video' }
          : { src: frame.previewUrl ?? getBrowserMediaThumbUrl(frame.url), kind: 'image' },
    render: ({ aspectClass, index }) =>
      frame.pending ? (
        <TimelineSkeletonTile delayIndex={index} tone={frame.saving ? 'syncing' : 'generating'} />
      ) : (
        <FeedTile
          url={frame.url}
          previewUrl={frame.previewUrl}
          posterUrl={frame.posterUrl}
          isVideo={frame.mediaType === 'video'}
          expiresAt={frame.expiresAt}
          aspectClass={aspectClass}
          onClick={() => open(frame.id)}
          onDelete={() => {
            setDeletingId(frame.id);
            return Promise.resolve(onDelete(frame.id)).finally(() => setDeletingId(null));
          }}
          isDeleting={deletingId === frame.id}
        />
      ),
  }));
  if (status === 'loading') return <MediaGridSkeleton />;
  if (status === 'error') {
    return (
      <Alert variant="danger">
        <AlertContent>
          <AlertTitle>Could not load this gallery.</AlertTitle>
          <Button size="sm" variant="secondary" onClick={onRetry} className="mt-3">
            Try again
          </Button>
        </AlertContent>
      </Alert>
    );
  }
  if (frames.length === 0) {
    return (
      <EmptyState
        doodle={emptyDoodle}
        draw
        title={emptyTitle}
        description={emptyDescription}
        actions={emptyAction}
      />
    );
  }
  return (
    <>
      <MediaGrid entries={entries} />
      <MediaGridFooter
        hasMore={hasMore}
        loadingMore={loadingMore}
        moreFailed={moreFailed}
        onLoadMore={onLoadMore}
        scrollRoot={scrollRoot}
      />
      <ImageLightbox
        state={lightbox}
        onClose={() => setLightbox(null)}
        onNavigate={(index) => setLightbox((prev) => (prev ? { ...prev, index } : prev))}
      />
    </>
  );
}
