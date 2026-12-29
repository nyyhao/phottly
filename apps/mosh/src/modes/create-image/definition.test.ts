import { describe, expect, it } from 'vitest';
import { definition as createImage } from './definition';
const parse = (input: unknown) => createImage.input.schema.safeParse(input);
describe('create_image input', () => {
  it('accepts a prompt, an aspect ratio and reference asset ids', () => {
    const result = parse({
      prompt: '  a   product shot  ',
      aspectRatio: '9:16',
      referenceAssetIds: ['0190a000-0000-7000-8000-000000000001', '0190a000-0000-7000-8000-000000000002'],
    });
    expect(result.success && result.data).toEqual({
      prompt: 'a product shot',
      aspectRatio: '9:16',
      referenceAssetIds: ['0190a000-0000-7000-8000-000000000001', '0190a000-0000-7000-8000-000000000002'],
    });
  });
  it('defaults the aspect ratio to 1:1 and references to none', () => {
    const result = parse({ prompt: 'a mountain at dawn' });
    expect(result.success && result.data).toEqual({
      prompt: 'a mountain at dawn',
      aspectRatio: '1:1',
      referenceAssetIds: [],
    });
  });
  it('refuses an empty prompt', () => {
    expect(parse({ prompt: '' }).success).toBe(false);
  });
  it('refuses a prompt longer than 4000 characters', () => {
    expect(parse({ prompt: 'a'.repeat(4000) }).success).toBe(true);
    expect(parse({ prompt: 'a'.repeat(4001) }).success).toBe(false);
  });
  it('refuses a ratio outside the roster union', () => {
    expect(parse({ prompt: 'x', aspectRatio: '2:1' }).success).toBe(false);
  });
  it('refuses more references than the widest model on the roster allows', () => {
    const ids = Array.from(
      { length: 17 },
      (_, index) => `0190a000-0000-7000-8000-0000000000${String(index).padStart(2, '0')}`,
    );
    expect(parse({ prompt: 'x', referenceAssetIds: ids }).success).toBe(false);
  });
  it('refuses a URL where a reference asset id belongs', () => {
    expect(parse({ prompt: 'x', referenceAssetIds: ['https://cdn.example.com/ref.png'] }).success).toBe(false);
  });
  it('refuses fields the mode does not take', () => {
    expect(parse({ prompt: 'x', resolution: '2K' }).success).toBe(false);
  });
  it('prices every output at 1K with no planning fee', () => {
    expect(createImage.pricing.renderSpec({ prompt: 'x', aspectRatio: '1:1', referenceAssetIds: [] })).toEqual({
      kind: 'image',
      resolution: '1K',
    });
    expect(createImage.pricing.planningFee).toBe(false);
  });
  it('is open to every signed-in user across custom, create and workflow surfaces', () => {
    expect(createImage.surfaces).toEqual({ allowed: ['custom', 'create', 'workflow'], default: 'custom' });
    expect(createImage.access.entitlement).toBeNull();
    expect(createImage.lifecycle).toBe('active');
    expect(createImage.regeneration).toEqual({ allowed: false, reason: expect.any(String) });
  });
});
