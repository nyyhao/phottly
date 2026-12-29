export const MEDIA_GRID_CLASS =
  'grid w-full grid-cols-2 gap-2.5 @lg:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-5 @7xl:grid-cols-6';
export const MEDIA_GRID_GAP_CLASS = 'gap-2.5';
const COLUMN_BREAKPOINTS: ReadonlyArray<readonly [minWidth: number, columns: number]> = [
  [1280, 6],
  [1024, 5],
  [768, 4],
  [512, 3],
];
const MIN_COLUMNS = 2;
export function columnsForWidth(width: number): number {
  for (const [minWidth, columns] of COLUMN_BREAKPOINTS) if (width >= minWidth) return columns;
  return MIN_COLUMNS;
}
const TILE_ASPECTS: ReadonlyArray<readonly [className: string, ratio: number]> = [
  ['aspect-[9/16]', 9 / 16],
  ['aspect-[2/3]', 2 / 3],
  ['aspect-[3/4]', 3 / 4],
  ['aspect-[4/5]', 4 / 5],
  ['aspect-square', 1],
  ['aspect-[3/2]', 3 / 2],
  ['aspect-video', 16 / 9],
];
const DEFAULT_TILE_RATIO = 9 / 16;
export const DEFAULT_TILE_ASPECT_CLASS = 'aspect-[9/16]';
function nearestAspect(ratio: number): readonly [string, number] {
  let best = TILE_ASPECTS[0];
  for (const entry of TILE_ASPECTS) {
    if (Math.abs(entry[1] - ratio) < Math.abs(best[1] - ratio)) best = entry;
  }
  return best;
}
export function tileAspect(ratio: number | null | undefined): {
  className: string;
  ratio: number;
} {
  if (!ratio || !Number.isFinite(ratio) || ratio <= 0) {
    return { className: DEFAULT_TILE_ASPECT_CLASS, ratio: DEFAULT_TILE_RATIO };
  }
  const [className, snapped] = nearestAspect(ratio);
  return { className, ratio: snapped };
}
type LayoutBlock<T> =
  | {
      kind: 'columns';
      columns: T[][];
    }
  | {
      kind: 'full';
      item: T;
    };
export function layoutBlocks<T>(
  items: readonly T[],
  columnCount: number,
  options: {
    heightOf: (item: T) => number;
    isFullWidth?: (item: T) => boolean;
    pinnedColumn?: (item: T) => number | undefined;
  },
): LayoutBlock<T>[] {
  const count = Math.max(1, Math.floor(columnCount));
  const blocks: LayoutBlock<T>[] = [];
  let columns: T[][] | null = null;
  let heights: number[] = [];
  for (const item of items) {
    if (options.isFullWidth?.(item)) {
      blocks.push({ kind: 'full', item });
      columns = null;
      continue;
    }
    if (!columns) {
      columns = Array.from({ length: count }, () => []);
      heights = new Array<number>(count).fill(0);
      blocks.push({ kind: 'columns', columns });
    }
    const pinned = options.pinnedColumn?.(item);
    let target = 0;
    if (pinned !== undefined && pinned >= 0 && pinned < count) {
      target = pinned;
    } else {
      for (let column = 1; column < count; column += 1) {
        if (heights[column] < heights[target] - 1e-6) target = column;
      }
    }
    columns[target].push(item);
    heights[target] += options.heightOf(item);
  }
  return blocks;
}
