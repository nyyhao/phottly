'use client';
import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { MEDIA_RETENTION_DAYS } from '@/config/media-retention';
import { RotateCw } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import { EmptyState } from '@/components/mosh/empty-state';
import { Tabs, TabsList, TabsTrigger } from '@/components/mosh/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/mosh/select';
import { AssetReportDialog, type AssetReportTarget } from '@/components/studio/AssetReportDialog';
import { ImageLightbox, type LightboxState } from '@/components/studio/ImageLightbox';
import {
  getBrowserMediaThumbUrl,
  getBrowserMediaUrl,
  resolveStudioVideoPosterUrl,
} from '@/components/studio/studio.utils';
import { MediaGrid, MediaGridSkeleton, type MediaGridEntry } from '@/components/media-grid/MediaGrid';
import { Pagination } from '@/components/mosh/pagination';
import { AssetTile } from './AssetTile';
import {
  LIBRARY_DATE_RANGES,
  LIBRARY_FILTERS,
  LIBRARY_MODES,
  dateSectionLabel,
  isVideoAsset,
  normalizeLibraryDateRange,
  normalizeLibraryFilter,
  normalizeLibraryMode,
  normalizeLibraryPage,
  useAssetLibrary,
  type LibraryAsset,
  type LibraryDateRange,
  type LibraryFilter,
  type LibraryMode,
} from './asset-library';
function reportTargetFor(asset: LibraryAsset): AssetReportTarget {
  return {
    generationId: null,
    assetId: asset.id,
    url: asset.url,
    index: 0,
    assetType: isVideoAsset(asset) ? 'video' : 'image',
    mode: 'library',
  };
}
function LibraryEmptyState({ filter }: { filter: LibraryFilter }) {
  const copy = LIBRARY_FILTERS.find((entry) => entry.value === filter)?.empty ?? '';
  return (
    <EmptyState
      doodle="circle"
      title="Empty"
      description={copy}
      actions={
        <Button asChild>
          <Link href="/app/ai-studio">Open studio</Link>
        </Button>
      }
    />
  );
}
function LibraryGrid({
  filter,
  dateRange,
  mode,
  page,
  onPageChange,
}: {
  filter: LibraryFilter;
  dateRange: LibraryDateRange;
  mode: LibraryMode;
  page: number;
  onPageChange: (page: number) => void;
}) {
  const { assets, status, pageCount, empty, retry, removeAsset, ...library } = useAssetLibrary(
    filter,
    dateRange,
    mode,
    page,
  );
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [reportTarget, setReportTarget] = useState<AssetReportTarget | null>(null);
  const [lightboxDeleting, setLightboxDeleting] = useState(false);
  const sections = useMemo(() => {
    const now = new Date();
    const out: Array<{
      label: string;
      items: Array<{
        asset: LibraryAsset;
        index: number;
      }>;
    }> = [];
    assets.forEach((asset, index) => {
      const label = dateSectionLabel(asset.createdAt, now);
      const last = out[out.length - 1];
      if (last && last.label === label) {
        last.items.push({ asset, index });
      } else {
        out.push({ label, items: [{ asset, index }] });
      }
    });
    return out;
  }, [assets]);
  const lightboxState = useMemo<LightboxState | null>(() => {
    if (openIndex === null || assets.length === 0) return null;
    return {
      urls: assets.map((asset) => getBrowserMediaUrl(asset.url)),
      index: Math.min(openIndex, assets.length - 1),
      kinds: assets.map((asset) => (isVideoAsset(asset) ? 'video' : 'image')),
      posterUrls: assets.map((asset) => {
        const poster = isVideoAsset(asset) ? resolveStudioVideoPosterUrl(asset.metadata) : null;
        return poster ? getBrowserMediaUrl(poster) : null;
      }),
      assetIds: assets.map((asset) => asset.id),
      deleteTarget: { timelineItemId: 'library', itemType: 'custom' },
      reportTargets: assets.map(reportTargetFor),
    };
  }, [assets, openIndex]);
  const deleteFromLightbox = useCallback(async () => {
    if (openIndex === null) return;
    const asset = assets[openIndex];
    if (!asset) return;
    setLightboxDeleting(true);
    try {
      await removeAsset(asset.id);
      if (assets.length <= 1) {
        setOpenIndex(null);
      } else if (openIndex >= assets.length - 1) {
        setOpenIndex(openIndex - 1);
      }
    } catch {
    } finally {
      setLightboxDeleting(false);
    }
  }, [assets, openIndex, removeAsset]);
  if (status === 'loading') return <MediaGridSkeleton />;
  if (status === 'error') {
    return (
      <EmptyState
        doodle="x"
        title="Couldn't load your library"
        description="Check your connection, then try again."
        actions={
          <Button onClick={retry}>
            <RotateCw />
            Try again
          </Button>
        }
      />
    );
  }
  if (empty) return <LibraryEmptyState filter={filter} />;
  return (
    <>
      {assets.length === 0 ? <EmptyState doodle="circle" title="Nothing left on this page." /> : null}
      <div className="flex flex-col gap-8">
        {sections.map((section) => (
          <section key={`${section.label}-${section.items[0]?.index}`} aria-label={section.label}>
            <h2 className="mb-3 flex items-baseline gap-2 px-0.5">
              <span className="text-[15px] font-extrabold text-mosh-fg">{section.label}</span>
              <span className="text-[12px] font-bold tabular-nums text-mosh-faint">{section.items.length}</span>
            </h2>
            <MediaGrid
              entries={section.items.map(({ asset, index }): MediaGridEntry => ({
                key: asset.id,
                ratio: asset.width && asset.height ? asset.width / asset.height : null,
                measure: isVideoAsset(asset)
                  ? { src: getBrowserMediaUrl(asset.url), kind: 'video' }
                  : { src: asset.previewUrl ?? getBrowserMediaThumbUrl(asset.url), kind: 'image' },
                render: ({ aspectClass }) => (
                  <AssetTile
                    asset={asset}
                    aspectClass={aspectClass}
                    onOpen={() => setOpenIndex(index)}
                    onDelete={() => removeAsset(asset.id)}
                    onReport={() => setReportTarget(reportTargetFor(asset))}
                  />
                ),
              }))}
            />
          </section>
        ))}
      </div>

      <Pagination
        aria-label="Library pages"
        page={library.page}
        pageCount={pageCount}
        onPageChange={onPageChange}
        className="mx-auto mt-10"
      />

      <ImageLightbox
        state={lightboxState}
        onClose={() => setOpenIndex(null)}
        onNavigate={setOpenIndex}
        onDeletePhoto={deleteFromLightbox}
        isDeletingPhoto={lightboxDeleting}
        onReportAsset={() => {
          if (openIndex === null) return;
          const asset = assets[openIndex];
          setOpenIndex(null);
          if (asset) setReportTarget(reportTargetFor(asset));
        }}
      />
      <AssetReportDialog target={reportTarget} onClose={() => setReportTarget(null)} />
    </>
  );
}
export function AssetsBrowser() {
  const router = useRouter();
  const pathname = usePathname() ?? '/app/assets';
  const searchParams = useSearchParams();
  const filter = normalizeLibraryFilter(searchParams?.get('filter'));
  const dateRange = normalizeLibraryDateRange(searchParams?.get('since'));
  const mode = normalizeLibraryMode(searchParams?.get('mode'));
  const page = normalizeLibraryPage(searchParams?.get('page'));
  const [scrollRoot, setScrollRoot] = useState<HTMLDivElement | null>(null);
  const setParam = (key: string, value: string, current: string) => {
    if (value === current) return;
    const params = new URLSearchParams(searchParams?.toString() ?? '');
    if (value === 'all') params.delete(key);
    else params.set(key, value);
    params.delete('page');
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    scrollRoot?.scrollTo({ top: 0 });
  };
  const selectFilter = (next: string) => setParam('filter', normalizeLibraryFilter(next), filter);
  const selectDateRange = (next: string) => setParam('since', normalizeLibraryDateRange(next), dateRange);
  const selectMode = (next: string) => setParam('mode', normalizeLibraryMode(next), mode);
  const clearAll = () => {
    const params = new URLSearchParams(searchParams?.toString() ?? '');
    params.delete('filter');
    params.delete('since');
    params.delete('mode');
    params.delete('page');
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    scrollRoot?.scrollTo({ top: 0 });
  };
  const selectPage = (next: number) => {
    if (next === page) return;
    const params = new URLSearchParams(searchParams?.toString() ?? '');
    if (next <= 1) params.delete('page');
    else params.set('page', String(next));
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    scrollRoot?.scrollTo({ top: 0 });
  };
  const anyFilterOn = filter !== 'all' || dateRange !== 'all' || mode !== 'all';
  return (
    <div ref={setScrollRoot} className="@container mosh-scroll flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <header>
          <p className="mosh-kicker text-mosh-accent-text">Your library</p>
          <div className="mt-2 flex items-end gap-4">
            <h1 className="mosh-display text-[40px] leading-[0.9] text-mosh-fg sm:text-[56px]">Assets</h1>
            <p className="mosh-pen mb-1 -rotate-6 text-[16px] leading-none text-mosh-blush sm:mb-2 sm:text-[19px]">
              keep a copy
            </p>
          </div>
          <p className="mt-3 max-w-[52ch] text-[13.5px] font-medium leading-relaxed text-mosh-muted">
            Files expire after {MEDIA_RETENTION_DAYS} days. Studio administrators can view your uploads and
            creations.
          </p>
        </header>

        <div className="sticky top-0 z-20 -mx-4 mt-6 bg-mosh-bg/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Tabs value={filter} onValueChange={selectFilter} variant="underline">
              <TabsList aria-label="Filter assets">
                {LIBRARY_FILTERS.map((entry) => (
                  <TabsTrigger key={entry.value} value={entry.value}>
                    {entry.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <Select value={dateRange} onValueChange={selectDateRange}>
                <SelectTrigger size="md" aria-label="Filter by date" className="w-[152px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LIBRARY_DATE_RANGES.map((entry) => (
                    <SelectItem key={entry.value} value={entry.value}>
                      {entry.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={mode} onValueChange={selectMode}>
                <SelectTrigger size="md" aria-label="Filter by mode" className="w-[168px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LIBRARY_MODES.map((entry) => (
                    <SelectItem key={entry.value} value={entry.value}>
                      {entry.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {anyFilterOn ? (
                <Button variant="ghost" size="sm" onClick={clearAll}>
                  Clear
                </Button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-4">
          <LibraryGrid
            key={`${filter}-${dateRange}-${mode}`}
            filter={filter}
            dateRange={dateRange}
            mode={mode}
            page={page}
            onPageChange={selectPage}
          />
        </div>
      </div>
    </div>
  );
}
