'use client';
import type { ReactNode } from 'react';
import { ChevronUp } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import { MediaGrid, type MediaGridEntry } from '@/components/media-grid/MediaGrid';
import type { TimelineItem } from './studio-conversation-tab.types';
import {
  MAX_TIMELINE_SKELETON_COUNT,
  TIMELINE_FAILED_HEAD,
  TIMELINE_PROVIDER_HEAD,
  TIMELINE_SAFETY_HEAD,
} from './studio-conversation-tab.constants';
import { TimelineSkeletonTile, TimelineFailedTile, TimelineCancelControl } from './TimelineTiles';
import { FeedTile } from './FeedTile';
import type { GenerationDebugTab } from './AdminGenerationDebug';
import {
  AdminProviderBadge,
  describeTraceForTile,
  failedFrames,
  pendingFrames,
  useNow,
  type AdminGenerationTrace,
} from './AdminGenerationTrace';
export function ChatThread({
  items,
  hasMore,
  loadingMore,
  onLoadMore,
  hideFailed,
  onLightbox,
  onMakeVideo,
  onVary,
  onUseAsBase,
  onUseInUgc,
  onEdit,
  onRegen,
  onReport,
  onShowPrompt,
  onShowGenerationDebug,
  adminTraces,
  regeneratingAssetIds,
  onCancelGeneration,
  cancellingGenerationIds,
  onDeleteGenerationPhoto,
  deletingGenerationPhotoKeys,
}: {
  items: TimelineItem[];
  personaName: string;
  personaNameFull?: string;
  personaThumb: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  hideFailed?: boolean;
  onLightbox: (item: TimelineItem, index: number) => void;
  onMakeVideo?: (item: TimelineItem, index: number) => void;
  onVary?: (item: TimelineItem, index: number) => void;
  onUseAsBase?: (item: TimelineItem, index: number) => void;
  onUseInUgc?: (item: TimelineItem, index: number) => void;
  onEdit?: (item: TimelineItem, index: number) => void;
  onRegen?: (item: TimelineItem, index: number) => void;
  onReport?: (item: TimelineItem, index: number) => void;
  onShowPrompt?: (item: TimelineItem, index: number) => void;
  onShowGenerationDebug?: (item: TimelineItem, tab: GenerationDebugTab) => void;
  adminTraces?: Record<string, AdminGenerationTrace | null>;
  regeneratingAssetIds?: Set<string>;
  onCancelGeneration?: (item: TimelineItem) => Promise<void>;
  cancellingGenerationIds?: Set<string>;
  onDeleteGenerationPhoto?: (item: TimelineItem, index: number) => Promise<void>;
  deletingGenerationPhotoKeys?: Set<string>;
}) {
  const now = useNow(
    Boolean(adminTraces) && items.some((entry) => entry.status === 'pending' || entry.status === 'processing'),
  );
  return (
    <div className="mx-auto flex w-full min-w-0 max-w-[min(100%,1400px)] 2xl:max-w-[min(100%,1680px)] flex-col gap-3 pt-4 sm:pt-6">
      {hasMore && (
        <div className="flex justify-center py-1">
          <Button
            variant="soft"
            onClick={onLoadMore}
            disabled={loadingMore}
            loading={loadingMore}
            loadingText="Loading older…"
          >
            <ChevronUp />
            Load older generations
          </Button>
        </div>
      )}
      <MediaGrid
        entries={items.flatMap((item): MediaGridEntry[] => {
          const isProcessing = item.status === 'pending' || item.status === 'processing';
          const isFailed = item.status === 'failed';
          const isSuccessWithoutAssets = item.status === 'success' && item.urls.length === 0;
          const isVideo = item.type === 'video';
          const showSkeletons = isProcessing || isSuccessWithoutAssets;
          const skeletonCount = Math.max(1, Math.min(item.skeletonCount, MAX_TIMELINE_SKELETON_COUNT));
          const canCancel =
            Boolean(item.sourceGenerationId) &&
            (isProcessing || isSuccessWithoutAssets) &&
            Boolean(onCancelGeneration);
          const failedSlots: {
            key: string;
            head: string;
          }[] = [];
          if (!hideFailed && isFailed) {
            const expected = Math.max(1, item.skeletonCount || 1);
            const failedCount = Math.min(Math.max(1, expected - item.urls.length), MAX_TIMELINE_SKELETON_COUNT);
            for (let i = 0; i < failedCount; i += 1) {
              failedSlots.push({
                key: `${item.id}-fail-${i}`,
                head: TIMELINE_FAILED_HEAD,
              });
            }
          } else if (!hideFailed && item.partialSummary) {
            const missing = Math.min(
              Math.max(0, item.partialSummary.requested - item.partialSummary.delivered),
              MAX_TIMELINE_SKELETON_COUNT,
            );
            const safety = Math.min(item.partialSummary.safetyBlocked, missing);
            const provider = missing - safety;
            for (let i = 0; i < safety; i += 1) {
              failedSlots.push({
                key: `${item.id}-safe-${i}`,
                head: TIMELINE_SAFETY_HEAD,
              });
            }
            for (let i = 0; i < provider; i += 1) {
              failedSlots.push({
                key: `${item.id}-prov-${i}`,
                head: TIMELINE_PROVIDER_HEAD,
              });
            }
          }
          const trace = item.sourceGenerationId ? adminTraces?.[item.sourceGenerationId] : undefined;
          const tracePending = pendingFrames(trace);
          const traceFailed = failedFrames(trace);
          const cell = (
            key: string,
            draw: (aspectClass: string) => ReactNode,
            fullWidth = false,
          ): MediaGridEntry => ({
            key,
            fullWidth,
            render: ({ aspectClass }) => draw(aspectClass),
          });
          return [
            ...item.urls.map((url, idx) => {
              const assetId = item.assetIds?.[idx];
              const posterUrl = item.posterUrls?.[idx] ?? null;
              const canDeletePhoto = Boolean(assetId && onDeleteGenerationPhoto && item.status === 'success');
              return cell(`${item.id}-${idx}`, (aspectClass) => (
                <FeedTile
                  url={url}
                  posterUrl={posterUrl}
                  isVideo={isVideo}
                  aspectClass={aspectClass}
                  onClick={() => onLightbox(item, idx)}
                  onMakeVideo={onMakeVideo && !isVideo ? () => onMakeVideo(item, idx) : undefined}
                  onVary={onVary && !isVideo ? () => onVary(item, idx) : undefined}
                  onUseAsBase={onUseAsBase && !isVideo ? () => onUseAsBase(item, idx) : undefined}
                  onUseInUgc={onUseInUgc && !isVideo ? () => onUseInUgc(item, idx) : undefined}
                  onEdit={onEdit && !isVideo ? () => onEdit(item, idx) : undefined}
                  onRegen={onRegen && !isVideo ? () => onRegen(item, idx) : undefined}
                  isRegenerating={Boolean(assetId && regeneratingAssetIds?.has(assetId))}
                  onReport={onReport ? () => onReport(item, idx) : undefined}
                  onShowPrompt={onShowPrompt && assetId ? () => onShowPrompt(item, idx) : undefined}
                  onShowPayload={
                    onShowGenerationDebug && item.sourceGenerationId
                      ? () => onShowGenerationDebug(item, 'payload')
                      : undefined
                  }
                  adminOverlay={
                    trace?.outputs?.[idx] ? <AdminProviderBadge output={trace.outputs[idx]!} /> : undefined
                  }
                  onDelete={
                    canDeletePhoto && onDeleteGenerationPhoto
                      ? () => onDeleteGenerationPhoto(item, idx)
                      : undefined
                  }
                  isDeleting={deletingGenerationPhotoKeys?.has(`${item.id}:${idx}`) ?? false}
                />
              ));
            }),
            ...(showSkeletons && item.skeletonCount > 0
              ? Array.from({ length: skeletonCount }, (_, idx) =>
                  cell(`${item.id}-sk-${idx}`, () => (
                    <TimelineSkeletonTile
                      delayIndex={idx}
                      adminStatus={trace ? describeTraceForTile(trace, tracePending[idx], now) : null}
                      tone={isSuccessWithoutAssets ? 'syncing' : 'generating'}
                    />
                  )),
                )
              : []),
            ...failedSlots.map((slot, slotIndex) =>
              cell(slot.key, () => (
                <TimelineFailedTile
                  head={slot.head}
                  adminStatus={
                    traceFailed[slotIndex] ? describeTraceForTile(trace, traceFailed[slotIndex], now) : null
                  }
                  onShowPrompt={
                    onShowGenerationDebug && item.sourceGenerationId
                      ? () => onShowGenerationDebug(item, 'prompt')
                      : undefined
                  }
                  onShowPayload={
                    onShowGenerationDebug && item.sourceGenerationId
                      ? () => onShowGenerationDebug(item, 'payload')
                      : undefined
                  }
                />
              )),
            ),
            ...(canCancel && onCancelGeneration
              ? [
                  cell(
                    `${item.id}-cancel`,
                    () => (
                      <TimelineCancelControl
                        isCancelling={cancellingGenerationIds?.has(item.id) ?? false}
                        onCancel={() => onCancelGeneration(item)}
                      />
                    ),
                    true,
                  ),
                ]
              : []),
          ];
        })}
      />
    </div>
  );
}
