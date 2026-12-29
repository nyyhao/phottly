import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { burnSlideText, wrapText } from './text-render';
describe('wrapText', () => {
  it('respects the max character width', () => {
    expect(wrapText('one two three four', 9)).toEqual(['one two', 'three', 'four']);
  });
  it('hard-splits a single word longer than the max width', () => {
    expect(wrapText('supercalifragilistic', 8).every((line) => line.length <= 8)).toBe(true);
  });
});
describe('burnSlideText', () => {
  const styles = ['classic_white', 'pill', 'small_lower'] as const;
  it.each(styles)('composites overlay text onto the frame without changing its dimensions (%s)', async (style) => {
    const base = await sharp({
      create: { width: 540, height: 960, channels: 3, background: { r: 40, g: 40, b: 60 } },
    })
      .jpeg()
      .toBuffer();
    const burned = await burnSlideText(base, {
      text: '5 shifts that quietly changed everything for me:',
      subText: style === 'pill' ? '(from someone who used to spiral)' : null,
      style,
      position: 'upper_third',
    });
    const meta = await sharp(burned).metadata();
    expect(meta.width).toBe(540);
    expect(meta.height).toBe(960);
    expect(burned.length).not.toBe(base.length);
    const [baseRaw, burnedRaw] = await Promise.all([sharp(base).raw().toBuffer(), sharp(burned).raw().toBuffer()]);
    expect(burnedRaw).not.toEqual(baseRaw);
  });
});
