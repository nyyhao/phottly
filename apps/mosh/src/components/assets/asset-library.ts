'use client';
import { useEffect, useMemo } from 'react';
import type { AssetLibraryItemResponse } from '@/contracts/media';
import { paths } from '@/features/api';
import { useAssetPages } from '@/features/media';
import type { StudioAssetKind } from './studio-assets';
import { MODE_LIBRARY_OPTIONS, type LibraryModeOption } from '@/modes/_kit/screens';
export type LibraryAsset = {
  id: string;
  kind: StudioAssetKind;
  name: string | null;
  contentType: string;
  sizeBytes: number;
  expiresAt: string | null;
  sourceGenerationId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  url: string;
  thumbnailUrl: string | null;
  previewUrl: string | null;
  width: number | null;
  height: number | null;
};
export type LibraryFilter = 'all' | 'photos' | 'videos' | 'faces' | 'uploads';
export const LIBRARY_DATE_RANGES = [
  { value: 'all', label: 'Any time' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'Last 30 days' },
  { value: 'year', label: 'Last year' },
] as const;
export type LibraryDateRange = (typeof LIBRARY_DATE_RANGES)[number]['value'];
export function normalizeLibraryDateRange(value: string | null | undefined): LibraryDateRange {
  return LIBRARY_DATE_RANGES.some((entry) => entry.value === value) ? (value as LibraryDateRange) : 'all';
}
const RETIRED_LIBRARY_MODES: readonly LibraryModeOption[] = [
  { value: 'ultrareal_fits', label: 'UltraReal fits', order: 90 },
  { value: 'viral', label: 'Viral', order: 100 },
];
export const LIBRARY_MODES: readonly {
  readonly value: string;
  readonly label: string;
}[] = [
  { value: 'all', label: 'Any mode' },
  ...[...MODE_LIBRARY_OPTIONS, ...RETIRED_LIBRARY_MODES]
    .sort((a, b) => a.order - b.order)
    .map(({ value, label }) => ({ value, label })),
];
export type LibraryMode = string;
export function normalizeLibraryMode(value: string | null | undefined): LibraryMode {
  return LIBRARY_MODES.some((entry) => entry.value === value) ? (value as LibraryMode) : 'all';
}
export const LIBRARY_FILTERS: ReadonlyArray<{
  value: LibraryFilter;
  label: string;
  empty: string;
}> = [
  { value: 'all', label: 'All', empty: 'Nothing saved yet.' },
  { value: 'photos', label: 'Photos', empty: 'No photos yet.' },
  { value: 'videos', label: 'Videos', empty: 'No videos yet.' },
  { value: 'faces', label: 'Faces', empty: 'No faces yet.' },
  { value: 'uploads', label: 'Uploads', empty: 'No uploads yet.' },
];
export function normalizeLibraryFilter(value: string | null | undefined): LibraryFilter {
  return LIBRARY_FILTERS.some((filter) => filter.value === value) ? (value as LibraryFilter) : 'all';
}
export function isVideoAsset(asset: Pick<LibraryAsset, 'kind' | 'contentType'>): boolean {
  return asset.kind === 'video' || asset.contentType.startsWith('video/');
}
export function isFaceAsset(asset: Pick<LibraryAsset, 'kind'>): boolean {
  return asset.kind === 'avatar' || asset.kind === 'persona_ref' || asset.kind === 'persona_angle';
}
export function assetTag(asset: LibraryAsset): string | null {
  if (isVideoAsset(asset)) return 'Video';
  if (isFaceAsset(asset)) return asset.kind === 'avatar' ? 'Face' : 'Face ref';
  if (!asset.sourceGenerationId) return 'Upload';
  return null;
}
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}
export function dateSectionLabel(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Earlier';
  const days = Math.round((startOfLocalDay(now) - startOfLocalDay(date)) / DAY_MS);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return 'This week';
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString(undefined, sameYear ? { month: 'long' } : { month: 'long', year: 'numeric' });
}
export function formatAssetTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
export function formatAssetSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
const PAGE_SIZE = 48;
function libraryAssetFilters(filter: LibraryFilter) {
  switch (filter) {
    case 'photos':
      return { mediaType: 'image', origin: 'generation' } as const;
    case 'videos':
      return { mediaType: 'video' } as const;
    case 'faces':
      return { purpose: 'face' } as const;
    case 'uploads':
      return { origin: 'upload' } as const;
    default:
      return {};
  }
}
function sinceForDateRange(range: LibraryDateRange): string | undefined {
  const days = { today: 1, week: 7, month: 30, year: 365 }[range as Exclude<LibraryDateRange, 'all'>];
  if (days === undefined) return undefined;
  const hourStart = Math.floor(Date.now() / HOUR_MS) * HOUR_MS;
  return new Date(hourStart - days * DAY_MS).toISOString();
}
function toLibraryAsset(item: AssetLibraryItemResponse): LibraryAsset {
  const video = item.mediaType === 'video';
  const thumbnail = item.thumbnailStatus === 'ready' ? paths.assetContent(item.id, 'thumbnail') : null;
  return {
    id: item.id,
    kind: video ? 'video' : item.purpose === 'face' ? 'avatar' : 'creation',
    name: item.name,
    contentType: item.contentType,
    sizeBytes: item.sizeBytes ?? 0,
    expiresAt: item.expiresAt,
    sourceGenerationId: item.sourceRunId,
    metadata: video && thumbnail !== null ? { posterUrl: thumbnail } : null,
    createdAt: item.createdAt,
    url: paths.assetContent(item.id, 'original'),
    thumbnailUrl: thumbnail,
    previewUrl: item.previewUrl,
    width: item.width,
    height: item.height,
  };
}
export function normalizeLibraryPage(value: string | null | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 1 ? page : 1;
}
export function useAssetLibrary(
  filter: LibraryFilter,
  dateRange: LibraryDateRange = 'all',
  mode: LibraryMode = 'all',
  page = 1,
) {
  const groupFilters = useMemo(() => libraryAssetFilters(filter), [filter]);
  const sinceIso = useMemo(() => sinceForDateRange(dateRange), [dateRange]);
  const pages = useAssetPages({
    limit: PAGE_SIZE,
    ...(sinceIso ? { since: sinceIso } : {}),
    ...(mode !== 'all' ? { mode } : {}),
    ...groupFilters,
  });
  const loaded = pages.pages;
  const { hasMore, loadingMore, moreFailed, loadMore } = pages;
  const wantsMore = page > loaded.length && hasMore;
  useEffect(() => {
    if (pages.status === 'ready' && wantsMore && !loadingMore && !moreFailed) loadMore();
  }, [loadMore, loadingMore, moreFailed, pages.status, wantsMore]);
  const currentPage = Math.min(page, Math.max(1, loaded.length));
  const pageItems = loaded[currentPage - 1];
  const assets = useMemo(() => (pageItems ?? []).map(toLibraryAsset), [pageItems]);
  return {
    assets,
    status:
      pages.status === 'ready' && wantsMore
        ? moreFailed
          ? ('error' as const)
          : ('loading' as const)
        : pages.status,
    page: currentPage,
    pageCount: loaded.length + (hasMore ? 1 : 0),
    empty: loaded.every((items) => items.length === 0) && !hasMore,
    moreFailed,
    retry: moreFailed ? loadMore : pages.refresh,
    removeAsset: pages.remove,
  };
}
