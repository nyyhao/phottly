'use client';
import { useCallback, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { toast } from '@/components/mosh/toast';
import type { AssetLibraryItemResponse } from '@/contracts/media';
import { paths } from '@/features/api/index';
import { useAssetPages } from '@/features/media/index';
export type ModeFrame = {
  id: string;
  name: string | null;
  url: string;
  mediaType: 'image' | 'video';
  previewUrl?: string | null;
  posterUrl: string | null;
  width?: number | null;
  height?: number | null;
  createdAt: string;
  expiresAt: string | null;
  pending?: boolean;
  saving?: boolean;
};
const PAGE_SIZE = 48;
const RUN_MODE_BY_GALLERY_MODE: Record<string, string> = {
  free_image: 'create_image',
  free_video: 'create_video',
};
function toFrame(item: AssetLibraryItemResponse): ModeFrame {
  return {
    id: item.id,
    name: item.name,
    url: paths.assetContent(item.id, 'original'),
    previewUrl: item.previewUrl,
    mediaType: item.mediaType,
    posterUrl: item.thumbnailStatus === 'ready' ? paths.assetContent(item.id, 'thumbnail') : null,
    width: item.width,
    height: item.height,
    createdAt: item.createdAt,
    expiresAt: item.expiresAt,
  };
}
export function useModeGallery(
  mode: string,
  filter?: {
    surface?: string;
  },
) {
  const surface = filter?.surface;
  const pages = useAssetPages({
    mode: RUN_MODE_BY_GALLERY_MODE[mode] ?? mode,
    ...(surface ? { surface } : {}),
    limit: PAGE_SIZE,
  });
  const [placeholders, setPlaceholders] = useState<ModeFrame[]>([]);
  const frames = useMemo(() => [...placeholders, ...pages.items.map(toFrame)], [pages.items, placeholders]);
  const { remove } = pages;
  const removeFrame = useCallback(
    async (frameId: string) => {
      try {
        await remove(frameId);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Could not delete this photo.');
      }
    },
    [remove],
  );
  return {
    frames,
    setFrames: setPlaceholders as Dispatch<SetStateAction<ModeFrame[]>>,
    status: pages.status,
    hasMore: pages.hasMore,
    loadingMore: pages.loadingMore,
    moreFailed: pages.moreFailed,
    loadMore: pages.loadMore,
    refresh: pages.refresh,
    removeFrame,
  };
}
