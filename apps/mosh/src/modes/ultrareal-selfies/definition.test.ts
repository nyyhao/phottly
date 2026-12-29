import { describe, expect, it } from 'vitest';
import { definition as ultrarealSelfies } from './definition';
const parse = (input: unknown) => ultrarealSelfies.input.schema.safeParse(input);
const baseImageAssetId = '0190a000-0000-7000-8000-000000000008';
describe('ultrareal_selfies input', () => {
  it('accepts an empty request, defaulting lighting to bright', () => {
    expect(parse({}).data).toEqual({ lighting: 'bright' });
  });
  it('accepts a base image override, a lighting mood and the verbatim lane', () => {
    const result = parse({ baseImageAssetId, lighting: 'dark', identityAngles: 'verbatim' });
    expect(result.success && result.data).toEqual({
      baseImageAssetId,
      lighting: 'dark',
      identityAngles: 'verbatim',
    });
  });
  it('refuses a lighting value outside bright/mix/dark', () => {
    expect(parse({ lighting: 'neon' }).success).toBe(false);
  });
  it('refuses an identityAngles value other than verbatim', () => {
    expect(parse({ identityAngles: 'always' }).success).toBe(false);
  });
  it('refuses a base image id that is not a uuid', () => {
    expect(parse({ baseImageAssetId: 'not-a-uuid' }).success).toBe(false);
  });
  it('refuses fields the mode does not take', () => {
    expect(parse({ frameCount: 4 }).success).toBe(false);
  });
  it('marks identityAngles as the only admin-only field', () => {
    expect(ultrarealSelfies.input.adminOnlyFields).toEqual(['identityAngles']);
  });
  it('prices every output at 1K with no planning fee', () => {
    expect(ultrarealSelfies.pricing.renderSpec({ lighting: 'bright' })).toEqual({
      kind: 'image',
      resolution: '1K',
    });
    expect(ultrarealSelfies.pricing.planningFee).toBe(false);
  });
  it('offers 1-12 outputs, defaulting to 4, behind the UltraReal entitlement', () => {
    expect(ultrarealSelfies.outputs).toEqual({ min: 1, max: 12, default: 4 });
    expect(ultrarealSelfies.access.entitlement).toBe('ultrareal_modes');
  });
  it('defaults to Nano Banana 2 Lite on the full seven-model ladder', () => {
    expect(ultrarealSelfies.models?.default).toBe('nano-banana-2-lite');
    expect(ultrarealSelfies.models?.allowed).toHaveLength(7);
  });
  it('sends identity angles only in the verbatim lane and never anchors', () => {
    expect(ultrarealSelfies.rendering.identityAngles).toBe('verbatim_lane_only');
    expect(ultrarealSelfies.rendering.anchorFirst).toBe(false);
  });
});
