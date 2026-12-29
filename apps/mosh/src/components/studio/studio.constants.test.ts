import { describe, expect, it } from 'vitest';
import { PHOTOSHOOT_MODE_RULES } from '@/config/photoshoot-modes';
import { INSPIRATION_FRAME_COUNT_OPTIONS, FRAME_COUNT_OPTIONS } from './studio.constants';
describe('frame count ladders', () => {
  it.each([
    ['photoshoot', FRAME_COUNT_OPTIONS],
    ['wall_text', FRAME_COUNT_OPTIONS],
    ['inspiration', INSPIRATION_FRAME_COUNT_OPTIONS],
  ] as const)('%s offers only counts the server accepts', (mode, options) => {
    const { min, max, defaultValue } = PHOTOSHOOT_MODE_RULES[mode];
    for (const option of options) {
      expect(option).toBeGreaterThanOrEqual(min);
      expect(option).toBeLessThanOrEqual(max);
    }
    expect(options).toContain(defaultValue);
  });
});
