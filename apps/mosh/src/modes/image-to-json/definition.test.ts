import { describe, expect, it } from 'vitest';
import { definition as imageToJson } from './definition';
const parse = (input: unknown) => imageToJson.input.schema.safeParse(input);
describe('image_to_json input', () => {
  it('requires the reference photo and takes optional instructions', () => {
    expect(parse({}).success).toBe(false);
    expect(parse({ instructions: 'night flash' }).success).toBe(false);
    const result = parse({
      referenceAssetId: '0190a000-0000-7000-8000-000000000001',
      instructions: '  make it a hard-flash night shot  ',
    });
    expect(result.success && result.data).toEqual({
      referenceAssetId: '0190a000-0000-7000-8000-000000000001',
      style: 'classic',
      instructions: 'make it a hard-flash night shot',
    });
  });
  it('lets instructions stay absent', () => {
    const result = parse({ referenceAssetId: '0190a000-0000-7000-8000-000000000001' });
    expect(result.success && result.data).toEqual({
      referenceAssetId: '0190a000-0000-7000-8000-000000000001',
      style: 'classic',
    });
  });
  it('reads the faithful document unless the run asks for the smartphone one', () => {
    const id = '0190a000-0000-7000-8000-000000000001';
    expect(parse({ referenceAssetId: id }).success && parse({ referenceAssetId: id }).data?.style).toBe('classic');
    const smartphone = parse({ referenceAssetId: id, style: 'smartphone' });
    expect(smartphone.success && smartphone.data.style).toBe('smartphone');
    expect(parse({ referenceAssetId: id, style: 'dslr' }).success).toBe(false);
  });
  it('refuses over-long instructions and unknown fields', () => {
    const id = '0190a000-0000-7000-8000-000000000001';
    expect(parse({ referenceAssetId: id, instructions: 'a'.repeat(2000) }).success).toBe(true);
    expect(parse({ referenceAssetId: id, instructions: 'a'.repeat(2001) }).success).toBe(false);
    expect(parse({ referenceAssetId: id, count: 4 }).success).toBe(false);
  });
  it('produces exactly one output, priced like one nano-banana-2 1K image, for paying tiers', () => {
    expect(imageToJson.outputs).toEqual({ min: 1, max: 1, default: 1 });
    expect(imageToJson.models).toEqual({ allowed: ['nano-banana-2'], default: 'nano-banana-2' });
    expect(imageToJson.pricing.renderSpec({ referenceAssetId: 'x', style: 'classic' })).toEqual({
      kind: 'image',
      resolution: '1K',
    });
    expect(imageToJson.pricing.planningFee).toBe(false);
    expect(imageToJson.access.entitlement).toBe('image_to_json');
    expect(imageToJson.surfaces).toEqual({ allowed: ['json'], default: 'json' });
    expect(imageToJson.moderation).toEqual({
      textFields: ['instructions'],
      images: 'all_references',
      outputs: false,
    });
  });
});
