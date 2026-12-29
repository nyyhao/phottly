import { describe, expect, it } from 'vitest';
import { AppError, isAppError } from '@/server/kernel/domain/errors';
import { MODEL_CATALOG, providerUsdCostForRenderSpec } from './catalog';
import { MODEL_KEYS, RETIRED_MODEL_KEYS } from './model-keys';
import type { RenderSpec } from './render-spec';
function catchAppError(fn: () => unknown): AppError {
  try {
    fn();
  } catch (error) {
    if (isAppError(error)) {
      return error;
    }
    throw error;
  }
  throw new Error('expected the call to throw an AppError');
}
describe('model catalog', () => {
  it('has exactly one entry per key in MODEL_KEYS', () => {
    expect(Object.keys(MODEL_CATALOG).sort()).toEqual([...MODEL_KEYS].sort());
  });
  it('gives every active model a serving group, a reference cap and at least one aspect ratio', () => {
    for (const key of MODEL_KEYS) {
      const entry = MODEL_CATALOG[key];
      if (entry.lifecycle === 'retired') {
        continue;
      }
      expect(entry.providerGroup).toBeTruthy();
      expect(entry.maxReferenceImages).toBeGreaterThan(0);
      expect(entry.aspectRatios.length).toBeGreaterThan(0);
    }
  });
  it('retires z-image with no serving or cost data, its provider history is unknown', () => {
    const entry = MODEL_CATALOG['z-image'];
    expect(entry.lifecycle).toBe('retired');
    expect(entry).not.toHaveProperty('providerGroup');
    expect(entry).not.toHaveProperty('imageCostsUsd');
  });
  it('prices an offered image spec at the model’s USD per resolution', () => {
    expect(providerUsdCostForRenderSpec('nano-banana-2', { kind: 'image', resolution: '1K' })).toBeCloseTo(
      0.04,
      10,
    );
    expect(providerUsdCostForRenderSpec('nano-banana-2', { kind: 'image', resolution: '4K' })).toBeCloseTo(
      0.09,
      10,
    );
    expect(providerUsdCostForRenderSpec('gpt-image-2-5-flare', { kind: 'image', resolution: '2K' })).toBeCloseTo(
      0.013,
      10,
    );
    expect(providerUsdCostForRenderSpec('seedream-5-pro', { kind: 'image', resolution: '1K' })).toBe(
      providerUsdCostForRenderSpec('seedream-5-pro', { kind: 'image', resolution: '2K' }),
    );
  });
  it('prices an offered video spec as USD/second × duration', () => {
    expect(
      providerUsdCostForRenderSpec('kling-3-0-video', { kind: 'video', quality: 'pro', durationSeconds: 7 }),
    ).toBeCloseTo(0.63, 10);
    expect(
      providerUsdCostForRenderSpec('seedance-2', { kind: 'video', quality: '1080p', durationSeconds: 4 }),
    ).toBeCloseTo(0.51 * 4, 10);
    expect(
      providerUsdCostForRenderSpec('seedance-2-fast', { kind: 'video', quality: '720p', durationSeconds: 15 }),
    ).toBeCloseTo(0.165 * 15, 10);
  });
  it('refuses a spec of the wrong kind for the model', () => {
    const videoSpec: RenderSpec = { kind: 'video', quality: 'std', durationSeconds: 6 };
    const error = catchAppError(() => providerUsdCostForRenderSpec('nano-banana-2', videoSpec));
    expect(error.kind).toBe('invalid');
    expect(error.code).toBe('generation.render_spec_not_offered');
  });
  it('refuses Seedance Fast at 1080p, a resolution it does not sell', () => {
    const error = catchAppError(() =>
      providerUsdCostForRenderSpec('seedance-2-fast', { kind: 'video', quality: '1080p', durationSeconds: 6 }),
    );
    expect(error.kind).toBe('invalid');
    expect(error.code).toBe('generation.render_spec_not_offered');
  });
  it('refuses Kling at 5 seconds, a duration it does not sell', () => {
    const error = catchAppError(() =>
      providerUsdCostForRenderSpec('kling-3-0-video', { kind: 'video', quality: 'std', durationSeconds: 5 }),
    );
    expect(error.kind).toBe('invalid');
    expect(error.code).toBe('generation.render_spec_not_offered');
  });
  it('refuses Seedance below its 4-second floor and above its 15-second ceiling', () => {
    const tooShort = catchAppError(() =>
      providerUsdCostForRenderSpec('seedance-2', { kind: 'video', quality: '720p', durationSeconds: 3 }),
    );
    expect(tooShort.code).toBe('generation.render_spec_not_offered');
    const tooLong = catchAppError(() =>
      providerUsdCostForRenderSpec('seedance-2', { kind: 'video', quality: '720p', durationSeconds: 16 }),
    );
    expect(tooLong.code).toBe('generation.render_spec_not_offered');
  });
  it('refuses every spec for a retired model', () => {
    for (const key of RETIRED_MODEL_KEYS) {
      const error = catchAppError(() => providerUsdCostForRenderSpec(key, { kind: 'image', resolution: '1K' }));
      expect(error.kind).toBe('invalid');
      expect(error.code).toBe('generation.model_retired');
    }
  });
});
