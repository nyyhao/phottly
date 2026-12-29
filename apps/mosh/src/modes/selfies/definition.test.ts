import { IMAGE_MODEL_KEYS } from '@/server/contexts/generation/domain/models/model-keys';
import { describe, expect, it } from 'vitest';
import { definition as selfies } from './definition';
const parse = (input: unknown) => selfies.input.schema.safeParse(input);
describe('selfies input', () => {
  it('defaults style to casual', () => {
    expect(parse({}).data).toEqual({ style: 'casual' });
  });
  it('accepts a style, brief, base image and partner', () => {
    const result = parse({
      style: 'normal',
      prompt: 'Evening sky',
      baseImageAssetId: '0190a000-0000-7000-8000-000000000001',
      partnerPersonaId: '0190a000-0000-7000-8000-000000000002',
    });
    expect(result.success && result.data).toEqual({
      style: 'normal',
      prompt: 'Evening sky',
      baseImageAssetId: '0190a000-0000-7000-8000-000000000001',
      partnerPersonaId: '0190a000-0000-7000-8000-000000000002',
    });
  });
  it('refuses a style outside normal and casual', () => {
    expect(parse({ style: 'viral' }).success).toBe(false);
  });
  it('limits the length of a brief', () => {
    expect(parse({ prompt: 'a'.repeat(2001) }).success).toBe(false);
  });
  it('refuses ids that are not uuids', () => {
    expect(parse({ baseImageAssetId: 'nope' }).success).toBe(false);
    expect(parse({ partnerPersonaId: 'nope' }).success).toBe(false);
  });
  it('refuses a product reference and other fields the mode does not take', () => {
    expect(parse({ productAssetId: '0190a000-0000-7000-8000-000000000001' }).success).toBe(false);
    expect(parse({ frameCount: 6 }).success).toBe(false);
  });
  it('offers 3 to 12 outputs, defaulting to 6, and is not teaser eligible', () => {
    expect(selfies.outputs).toEqual({ min: 3, max: 12, default: 6 });
    expect(selfies.access.teaserEligible).toBe(false);
  });
  it('renders at 1K with a planning fee', () => {
    expect(selfies.pricing.renderSpec({ style: 'casual' })).toEqual({ kind: 'image', resolution: '1K' });
    expect(selfies.pricing.planningFee).toBe(true);
  });
  it('defaults to nano-banana-2 among the full image model roster', () => {
    expect(selfies.models?.default).toBe('nano-banana-2');
    expect(selfies.models?.allowed).toEqual(IMAGE_MODEL_KEYS);
  });
});
