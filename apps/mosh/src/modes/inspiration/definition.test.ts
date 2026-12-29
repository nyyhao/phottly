import { describe, expect, it } from 'vitest';
import { definition as inspiration } from './definition';
const parse = (input: unknown) => inspiration.input.schema.safeParse(input);
const inspirationAssetId = '0190a000-0000-7000-8000-000000000001';
const baseImageAssetId = '0190a000-0000-7000-8000-000000000002';
describe('inspiration input', () => {
  it('accepts an inspiration photo alone, defaulting to lane a', () => {
    const result = parse({ inspirationAssetId });
    expect(result.success && result.data).toEqual({ inspirationAssetId, lane: 'a' });
  });
  it('accepts a base image override and an explicit lane', () => {
    const result = parse({ inspirationAssetId, baseImageAssetId, lane: 'b' });
    expect(result.success && result.data).toEqual({ inspirationAssetId, baseImageAssetId, lane: 'b' });
  });
  it('refuses a missing inspiration photo', () => {
    expect(parse({}).success).toBe(false);
  });
  it('refuses ids that are not uuids', () => {
    expect(parse({ inspirationAssetId: 'not-a-uuid' }).success).toBe(false);
    expect(parse({ inspirationAssetId, baseImageAssetId: 'not-a-uuid' }).success).toBe(false);
  });
  it('refuses a lane outside a/b', () => {
    expect(parse({ inspirationAssetId, lane: 'c' }).success).toBe(false);
  });
  it('refuses fields the mode does not take', () => {
    expect(parse({ inspirationAssetId, catalogTileId: 'x' }).success).toBe(false);
  });
  it('marks lane as the only admin-only field', () => {
    expect(inspiration.input.adminOnlyFields).toEqual(['lane']);
  });
  it('prices every output at 1K with a planning fee', () => {
    expect(inspiration.pricing.renderSpec({ inspirationAssetId, lane: 'a' })).toEqual({
      kind: 'image',
      resolution: '1K',
    });
    expect(inspiration.pricing.planningFee).toBe(true);
  });
  it('offers 2-8 outputs, defaulting to 4', () => {
    expect(inspiration.outputs).toEqual({ min: 2, max: 8, default: 4, offered: [2, 3, 4, 6, 8] });
  });
  it('defaults to Nano Banana 2 on the multi-reference model ladder', () => {
    expect(inspiration.models?.default).toBe('nano-banana-2');
    expect(inspiration.models?.allowed).toEqual([
      'nano-banana-2',
      'nano-banana-pro',
      'seedream-5-pro',
      'gpt-image-2-5-flare',
      'gpt-image-2-5-sunburst',
    ]);
  });
  it('carries no entitlement and always sends identity angles', () => {
    expect(inspiration.access.entitlement).toBeNull();
    expect(inspiration.rendering.identityAngles).toBe('always');
    expect(inspiration.rendering.anchorFirst).toBe(false);
  });
});
