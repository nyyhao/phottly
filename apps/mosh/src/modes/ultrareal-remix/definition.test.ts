import { describe, expect, it } from 'vitest';
import { definition as ultrarealRemix } from './definition';
const parse = (input: unknown) => ultrarealRemix.input.schema.safeParse(input);
const baseImageAssetId = '0190a000-0000-7000-8000-000000000006';
const sourceAssetId = '0190a000-0000-7000-8000-000000000007';
describe('ultrareal_remix input', () => {
  it('accepts an empty request, falling back to the persona photo', () => {
    expect(parse({}).data).toEqual({});
  });
  it('accepts a source photo and a base image override together', () => {
    const result = parse({ baseImageAssetId, sourceAssetId });
    expect(result.success && result.data).toEqual({ baseImageAssetId, sourceAssetId });
  });
  it('refuses ids that are not uuids', () => {
    expect(parse({ sourceAssetId: 'not-a-uuid' }).success).toBe(false);
    expect(parse({ baseImageAssetId: 'not-a-uuid' }).success).toBe(false);
  });
  it('refuses fields the mode does not take', () => {
    expect(parse({ lighting: 'dark' }).success).toBe(false);
  });
  it('has no admin-only fields', () => {
    expect(ultrarealRemix.input.adminOnlyFields).toEqual([]);
  });
  it('prices every output at 1K with no planning fee', () => {
    expect(ultrarealRemix.pricing.renderSpec({})).toEqual({ kind: 'image', resolution: '1K' });
    expect(ultrarealRemix.pricing.planningFee).toBe(false);
  });
  it('offers 1-12 outputs, defaulting to 4, behind the UltraReal entitlement', () => {
    expect(ultrarealRemix.outputs).toEqual({ min: 1, max: 12, default: 4 });
    expect(ultrarealRemix.access.entitlement).toBe('ultrareal_modes');
  });
  it('defaults to GPT Image v2 on the full seven-model ladder', () => {
    expect(ultrarealRemix.models?.default).toBe('gpt-image-2');
    expect(ultrarealRemix.models?.allowed).toHaveLength(7);
  });
  it('never sends identity angles and never anchors', () => {
    expect(ultrarealRemix.rendering.identityAngles).toBe('never');
    expect(ultrarealRemix.rendering.anchorFirst).toBe(false);
  });
});
