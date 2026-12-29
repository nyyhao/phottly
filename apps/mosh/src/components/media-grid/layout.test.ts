import { describe, expect, it } from 'vitest';
import { columnsForWidth, layoutBlocks, tileAspect } from './layout';
const tall = 16 / 9;
const square = 1;
describe('columnsForWidth', () => {
  it('matches the container-query breakpoints', () => {
    expect(columnsForWidth(0)).toBe(2);
    expect(columnsForWidth(511)).toBe(2);
    expect(columnsForWidth(512)).toBe(3);
    expect(columnsForWidth(768)).toBe(4);
    expect(columnsForWidth(1024)).toBe(5);
    expect(columnsForWidth(1280)).toBe(6);
    expect(columnsForWidth(4000)).toBe(6);
  });
});
describe('tileAspect', () => {
  it('snaps a ratio to the nearest compiled class', () => {
    expect(tileAspect(1024 / 1536).className).toBe('aspect-[2/3]');
    expect(tileAspect(1920 / 1080).className).toBe('aspect-video');
    expect(tileAspect(1).className).toBe('aspect-square');
  });
  it('falls back to 9:16 when the shape is unknown', () => {
    expect(tileAspect(null)).toEqual({ className: 'aspect-[9/16]', ratio: 9 / 16 });
    expect(tileAspect(0).className).toBe('aspect-[9/16]');
    expect(tileAspect(Number.NaN).className).toBe('aspect-[9/16]');
  });
});
describe('layoutBlocks', () => {
  const heightOf = (item: { h: number }) => item.h;
  const ids = (
    columns: Array<
      Array<{
        id: number;
      }>
    >,
  ) => columns.map((column) => column.map((item) => item.id));
  it('fills equal shapes row by row, left to right', () => {
    const items = Array.from({ length: 7 }, (_, id) => ({ id, h: tall }));
    const [block] = layoutBlocks(items, 3, { heightOf });
    expect(block.kind).toBe('columns');
    expect(
      ids(
        (
          block as {
            columns: Array<
              Array<{
                id: number;
              }>
            >;
          }
        ).columns,
      ),
    ).toEqual([
      [0, 3, 6],
      [1, 4],
      [2, 5],
    ]);
  });
  it('sends mixed shapes to the shortest column', () => {
    const items = [
      { id: 0, h: tall },
      { id: 1, h: square },
      { id: 2, h: square },
    ];
    const [block] = layoutBlocks(items, 2, { heightOf });
    expect(
      ids(
        (
          block as {
            columns: Array<
              Array<{
                id: number;
              }>
            >;
          }
        ).columns,
      ),
    ).toEqual([[0], [1, 2]]);
  });
  it('never moves placed items when more are appended', () => {
    const first = Array.from({ length: 10 }, (_, id) => ({ id, h: id % 3 === 0 ? square : tall }));
    const more = Array.from({ length: 10 }, (_, index) => ({ id: 10 + index, h: tall }));
    const [before] = layoutBlocks(first, 4, { heightOf }) as Array<{
      columns: Array<
        Array<{
          id: number;
        }>
      >;
    }>;
    const [after] = layoutBlocks([...first, ...more], 4, { heightOf }) as Array<{
      columns: Array<
        Array<{
          id: number;
        }>
      >;
    }>;
    ids(before.columns).forEach((column, index) => {
      expect(ids(after.columns)[index].slice(0, column.length)).toEqual(column);
    });
  });
  it('breaks the run around full-width items', () => {
    const items = [
      { id: 0, h: tall },
      { id: 1, h: tall, full: true },
      { id: 2, h: tall },
    ];
    const blocks = layoutBlocks(items, 2, { heightOf, isFullWidth: (item) => Boolean(item.full) });
    expect(blocks.map((block) => block.kind)).toEqual(['columns', 'full', 'columns']);
  });
  it('keeps pinned items in their column when heights change', () => {
    const items = [
      { id: 0, h: tall },
      { id: 1, h: tall },
      { id: 2, h: tall },
    ];
    const pins = new Map([
      [0, 0],
      [1, 1],
      [2, 0],
    ]);
    const resized = [items[0], { id: 1, h: square }, items[2]];
    const [block] = layoutBlocks(resized, 2, { heightOf, pinnedColumn: (item) => pins.get(item.id) });
    expect(
      ids(
        (
          block as {
            columns: Array<
              Array<{
                id: number;
              }>
            >;
          }
        ).columns,
      ),
    ).toEqual([[0, 2], [1]]);
  });
});
