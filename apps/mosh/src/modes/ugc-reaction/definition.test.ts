import { describe, expect, it } from 'vitest';
import { definition as ugcReaction } from './definition';
const parse = (input: unknown) => ugcReaction.input.schema.safeParse(input);
describe('ugc_reaction input', () => {
  it('accepts emotions, context and a base frame', () => {
    const result = parse({
      emotions: ['shocked', 'laughing'],
      context: '  a  surprise   gift ',
      baseImageAssetId: '0190a000-0000-7000-8000-000000000001',
    });
    expect(result.success && result.data).toEqual({
      emotions: ['shocked', 'laughing'],
      context: 'a surprise gift',
      baseImageAssetId: '0190a000-0000-7000-8000-000000000001',
    });
  });
  it('defaults to no picked emotions', () => {
    expect(parse({}).data).toEqual({ emotions: [] });
  });
  it('refuses unknown or repeated emotions', () => {
    expect(parse({ emotions: ['bored'] }).success).toBe(false);
    expect(parse({ emotions: ['shocked', 'shocked'] }).success).toBe(false);
  });
  it('refuses context longer than 200 characters after collapsing whitespace', () => {
    expect(parse({ context: 'a'.repeat(200) }).success).toBe(true);
    expect(parse({ context: 'a'.repeat(201) }).success).toBe(false);
  });
  it('refuses fields the mode does not take', () => {
    expect(parse({ lane: 'b' }).success).toBe(false);
  });
  it('prices every output at 1K with a planning fee', () => {
    expect(ugcReaction.pricing.renderSpec({ emotions: [] })).toEqual({ kind: 'image', resolution: '1K' });
    expect(ugcReaction.pricing.planningFee).toBe(true);
  });
});
