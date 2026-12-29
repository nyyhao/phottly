export const LOGO_HEART_PATH =
  'M50 96 L10 50 C-1 37 3 13 24 8.5 C37 6 46 13 50 22 C54 13 63 6 76 8.5 C97 13 101 37 90 50 Z';
export const LOGO_HEART_BARBS: ReadonlyArray<readonly [number, number]> = [
  [14, 44],
  [27, 11],
  [73, 11],
  [86, 44],
  [33, 72],
  [67, 72],
];
export const barbPath = ([x, y]: readonly [number, number]) =>
  `M${x - 7} ${y - 7} L${x + 7} ${y + 7} M${x + 7} ${y - 7} L${x - 7} ${y + 7}`;
export const LOGO_BARBS_PATH = LOGO_HEART_BARBS.map(barbPath).join(' ');
