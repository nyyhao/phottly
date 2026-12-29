import { describe, expect, it } from 'vitest';
import { definition as customScene } from './definition';
const parse = (input: unknown) => customScene.input.schema.safeParse(input);
describe('custom_scene input', () => {
  it('accepts a prompt, trimmed', () => {
    const result = parse({ prompt: '  a rooftop at golden hour  ' });
    expect(result.success && result.data).toEqual({ prompt: 'a rooftop at golden hour' });
  });
  it('accepts a base image override', () => {
    const result = parse({ prompt: 'x', baseImageAssetId: '0190a000-0000-7000-8000-000000000001' });
    expect(result.success && result.data).toEqual({
      prompt: 'x',
      baseImageAssetId: '0190a000-0000-7000-8000-000000000001',
    });
  });
  it('requires a non-empty prompt', () => {
    expect(parse({}).success).toBe(false);
    expect(parse({ prompt: '' }).success).toBe(false);
    expect(parse({ prompt: '   ' }).success).toBe(false);
  });
  it('refuses a prompt longer than 4000 characters', () => {
    expect(parse({ prompt: 'a'.repeat(4000) }).success).toBe(true);
    expect(parse({ prompt: 'a'.repeat(4001) }).success).toBe(false);
  });
  it('refuses a base image id that is not a uuid', () => {
    expect(parse({ prompt: 'x', baseImageAssetId: 'nope' }).success).toBe(false);
  });
  it('refuses fields the mode does not take', () => {
    expect(parse({ prompt: 'x', productAssetId: '0190a000-0000-7000-8000-000000000001' }).success).toBe(false);
  });
  it('offers 1 to 12 outputs, defaulting to 1, with identity angles always attached', () => {
    expect(customScene.outputs).toEqual({ min: 1, max: 12, default: 1 });
    expect(customScene.rendering.identityAngles).toBe('always');
  });
  it('renders at 1K with no planning fee', () => {
    expect(customScene.pricing.renderSpec({ prompt: 'x' })).toEqual({ kind: 'image', resolution: '1K' });
    expect(customScene.pricing.planningFee).toBe(false);
  });
});
