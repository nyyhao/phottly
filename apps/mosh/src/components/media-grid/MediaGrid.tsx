'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { RotateCw } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import { Skeleton } from '@/components/mosh/skeleton';
import { Spinner } from '@/components/mosh/spinner';
import { cn } from '@/lib/utils';
import {
  DEFAULT_TILE_ASPECT_CLASS,
  MEDIA_GRID_CLASS,
  MEDIA_GRID_GAP_CLASS,
  columnsForWidth,
  layoutBlocks,
  tileAspect,
} from './layout';
export type MediaGridEntry = {
  key: string;
  ratio?: number | null;
  measure?: {
    src: string;
    kind: 'image' | 'video';
  };
  fullWidth?: boolean;
  render: (tile: { aspectClass: string; index: number }) => ReactNode;
};
function useContainerColumns() {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [columns, setColumns] = useState(2);
  useLayoutEffect(() => {
    if (!node) return;
    const container = node.closest<HTMLElement>('.\\@container') ?? node;
    const measure = () => setColumns(columnsForWidth(container.clientWidth));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [node]);
  return { ref: setNode, columns };
}
function useMeasuredRatios(entries: readonly MediaGridEntry[]) {
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const started = useRef(new Set<string>());
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const record = (key: string, width: number, height: number) => {
      if (!width || !height) return;
      setRatios((prev) => (key in prev ? prev : { ...prev, [key]: width / height }));
    };
    for (const entry of entries) {
      if (entry.ratio || !entry.measure || started.current.has(entry.key)) continue;
      started.current.add(entry.key);
      const { key, measure } = entry;
      if (measure.kind === 'video') {
        const probe = document.createElement('video');
        probe.preload = 'metadata';
        probe.onloadedmetadata = () => record(key, probe.videoWidth, probe.videoHeight);
        probe.src = measure.src;
      } else {
        const probe = new Image();
        probe.decoding = 'async';
        probe.onload = () => record(key, probe.naturalWidth, probe.naturalHeight);
        probe.src = measure.src;
      }
    }
  }, [entries]);
  return ratios;
}
type Pins = {
  columns: number;
  byKey: ReadonlyMap<string, number>;
};
function pinsOf(
  blocks: ReturnType<
    typeof layoutBlocks<{
      entry: MediaGridEntry;
    }>
  >,
  columns: number,
): Pins {
  const byKey = new Map<string, number>();
  for (const block of blocks) {
    if (block.kind !== 'columns') continue;
    block.columns.forEach((column, index) => column.forEach((cell) => byKey.set(cell.entry.key, index)));
  }
  return { columns, byKey };
}
function samePins(a: Pins, b: Pins): boolean {
  if (a.columns !== b.columns || a.byKey.size !== b.byKey.size) return false;
  for (const [key, column] of b.byKey) if (a.byKey.get(key) !== column) return false;
  return true;
}
export function MediaGrid({ entries, className }: { entries: readonly MediaGridEntry[]; className?: string }) {
  const { ref, columns } = useContainerColumns();
  const measured = useMeasuredRatios(entries);
  const [pins, setPins] = useState<Pins>({ columns, byKey: new Map() });
  const placed = useMemo(
    () =>
      entries.map((entry, index) => {
        const aspect = tileAspect(entry.ratio ?? measured[entry.key]);
        return { entry, index, aspectClass: aspect.className, height: 1 / aspect.ratio };
      }),
    [entries, measured],
  );
  const blocks = useMemo(() => {
    const byKey = pins.columns === columns ? pins.byKey : undefined;
    return layoutBlocks(placed, columns, {
      heightOf: (cell) => cell.height,
      isFullWidth: (cell) => Boolean(cell.entry.fullWidth),
      pinnedColumn: (cell) => byKey?.get(cell.entry.key),
    });
  }, [columns, pins, placed]);
  const nextPins = pinsOf(blocks, columns);
  if (!samePins(pins, nextPins)) setPins(nextPins);
  const draw = (cell: (typeof placed)[number]) => (
    <div key={cell.entry.key} className="min-w-0">
      {cell.entry.render({ aspectClass: cell.aspectClass, index: cell.index })}
    </div>
  );
  return (
    <div ref={ref} className={cn('flex w-full flex-col', MEDIA_GRID_GAP_CLASS, className)}>
      {blocks.map((block, blockIndex) =>
        block.kind === 'full' ? (
          draw(block.item)
        ) : (
          <div key={`columns-${blockIndex}`} className={cn('flex w-full items-start', MEDIA_GRID_GAP_CLASS)}>
            {block.columns.map((column, columnIndex) => (
              <div key={columnIndex} className={cn('flex min-w-0 flex-1 flex-col', MEDIA_GRID_GAP_CLASS)}>
                {column.map(draw)}
              </div>
            ))}
          </div>
        ),
      )}
    </div>
  );
}
export function MediaGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className={MEDIA_GRID_CLASS} aria-busy>
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className={cn(DEFAULT_TILE_ASPECT_CLASS, 'w-full rounded-mosh-md')} />
      ))}
    </div>
  );
}
export function MediaGridFooter({
  hasMore,
  loadingMore,
  moreFailed = false,
  onLoadMore,
  scrollRoot = null,
  endLabel,
}: {
  hasMore: boolean;
  loadingMore: boolean;
  moreFailed?: boolean;
  onLoadMore: () => void;
  scrollRoot?: HTMLElement | null;
  endLabel?: ReactNode;
}) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || moreFailed || loadingMore) return;
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onLoadMore();
      },
      { root: scrollRoot, rootMargin: '0px 0px 1200px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, moreFailed, onLoadMore, scrollRoot]);
  return (
    <div ref={sentinelRef} className="flex h-24 items-center justify-center">
      {loadingMore ? <Spinner size="lg" label="Loading more" className="text-mosh-accent-text" /> : null}
      {!loadingMore && moreFailed ? (
        <Button variant="soft" size="sm" onClick={onLoadMore}>
          <RotateCw />
          Couldn&apos;t load more. Retry
        </Button>
      ) : null}
      {!loadingMore && !moreFailed && hasMore ? (
        <Button variant="soft" size="sm" onClick={onLoadMore}>
          Load more
        </Button>
      ) : null}
      {!loadingMore && !moreFailed && !hasMore ? endLabel : null}
    </div>
  );
}
