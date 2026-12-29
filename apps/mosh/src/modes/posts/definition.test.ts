import { describe, expect, it } from 'vitest';
import { definition as posts } from './definition';
const parse = (input: unknown) => posts.input.schema.safeParse(input);
describe('posts input', () => {
  it('accepts an empty request', () => {
    expect(parse({}).success).toBe(true);
  });
  it('trims a brief while preserving its style', () => {
    expect(parse({ prompt: '  Blue sky ' }).data).toEqual({ prompt: 'Blue sky' });
  });
  it('accepts a base image, a product reference, a partner persona and teaser', () => {
    const result = parse({
      baseImageAssetId: '0190a000-0000-7000-8000-000000000001',
      productAssetId: '0190a000-0000-7000-8000-000000000002',
      partnerPersonaId: '0190a000-0000-7000-8000-000000000003',
      teaser: true,
    });
    expect(result.success && result.data).toEqual({
      baseImageAssetId: '0190a000-0000-7000-8000-000000000001',
      productAssetId: '0190a000-0000-7000-8000-000000000002',
      partnerPersonaId: '0190a000-0000-7000-8000-000000000003',
      teaser: true,
    });
  });
  it('limits the length of a brief', () => {
    expect(parse({ prompt: 'a'.repeat(2001) }).success).toBe(false);
  });
  it('refuses ids that are not uuids', () => {
    expect(parse({ baseImageAssetId: 'not-a-uuid' }).success).toBe(false);
    expect(parse({ productAssetId: 'not-a-uuid' }).success).toBe(false);
    expect(parse({ partnerPersonaId: 'not-a-uuid' }).success).toBe(false);
  });
  it('refuses teaser set to anything but true', () => {
    expect(parse({ teaser: false }).success).toBe(false);
    expect(parse({ teaser: 'true' }).success).toBe(false);
  });
  it('refuses fields the mode does not take', () => {
    expect(parse({ frameCount: 6 }).success).toBe(false);
  });
  it('offers 3 to 12 outputs, defaulting to 6, with no fixed steps', () => {
    expect(posts.outputs).toEqual({ min: 3, max: 12, default: 6 });
    expect(posts.outputs.offered).toBeUndefined();
  });
  it('renders at 1K with a planning fee and is teaser eligible', () => {
    expect(posts.pricing.renderSpec({})).toEqual({ kind: 'image', resolution: '1K' });
    expect(posts.pricing.planningFee).toBe(true);
    expect(posts.access.teaserEligible).toBe(true);
  });
  it('defaults to nano-banana-2 among the full image model roster', () => {
    expect(posts.models?.default).toBe('nano-banana-2');
    expect(posts.models?.allowed).toContain('gpt-image-2-5-sunburst');
  });
});
