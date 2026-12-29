import { describe, expect, it } from 'vitest';
import { definition as edit } from './definition';
const parse = (input: unknown) => edit.input.schema.safeParse(input);
const sourceAssetId = '0190a000-0000-7000-8000-000000000001';
describe('edit input', () => {
  it('accepts a prompt and a source frame, trimming the prompt', () => {
    const result = parse({ prompt: '  make the sky pink  ', sourceAssetId });
    expect(result.success && result.data).toEqual({ prompt: 'make the sky pink', sourceAssetId });
  });
  it('requires a prompt', () => {
    expect(parse({ sourceAssetId }).success).toBe(false);
    expect(parse({ prompt: '', sourceAssetId }).success).toBe(false);
    expect(parse({ prompt: '   ', sourceAssetId }).success).toBe(false);
  });
  it('requires a source frame', () => {
    expect(parse({ prompt: 'make the sky pink' }).success).toBe(false);
    expect(parse({ prompt: 'make the sky pink', sourceAssetId: 'not-a-uuid' }).success).toBe(false);
  });
  it('refuses a prompt longer than 4000 characters', () => {
    expect(parse({ prompt: 'a'.repeat(4000), sourceAssetId }).success).toBe(true);
    expect(parse({ prompt: 'a'.repeat(4001), sourceAssetId }).success).toBe(false);
  });
  it('refuses fields the mode does not take', () => {
    expect(parse({ prompt: 'x', sourceAssetId, baseImageAssetId: sourceAssetId }).success).toBe(false);
  });
  it('offers 1 to 12 outputs, defaulting to 1, with no identity angles', () => {
    expect(edit.outputs).toEqual({ min: 1, max: 12, default: 1 });
    expect(edit.rendering.identityAngles).toBe('never');
  });
  it('renders at 1K with no planning fee', () => {
    expect(edit.pricing.renderSpec({ prompt: 'x', sourceAssetId })).toEqual({ kind: 'image', resolution: '1K' });
    expect(edit.pricing.planningFee).toBe(false);
  });
  it('plans statically and fails the run on a shortfall', () => {
    expect(edit.planning).toEqual({ kind: 'static', shortfall: 'fail_run' });
  });
});
