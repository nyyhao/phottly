import { describe, expect, it } from 'vitest';
import { definition as video } from './definition';
const parse = (input: unknown) => video.input.schema.safeParse(input);
describe('video input', () => {
  it('accepts a prompt, a Kling tier, a duration and a start frame', () => {
    const result = parse({
      prompt: '  a slow   push in  ',
      quality: 'pro',
      durationSeconds: 8,
      startFrameAssetId: '0190a000-0000-7000-8000-000000000001',
    });
    expect(result.success && result.data).toEqual({
      prompt: 'a slow push in',
      quality: 'pro',
      durationSeconds: 8,
      startFrameAssetId: '0190a000-0000-7000-8000-000000000001',
    });
  });
  it('defaults quality to std and duration to 6 seconds', () => {
    const result = parse({ prompt: 'wave at the camera' });
    expect(result.success && result.data).toEqual({
      prompt: 'wave at the camera',
      quality: 'std',
      durationSeconds: 6,
    });
  });
  it('refuses an empty prompt', () => {
    expect(parse({ prompt: '   ' }).success).toBe(false);
  });
  it('refuses a prompt longer than 1500 characters', () => {
    expect(parse({ prompt: 'a'.repeat(1500) }).success).toBe(true);
    expect(parse({ prompt: 'a'.repeat(1501) }).success).toBe(false);
  });
  it('takes any catalog quality: the model catalog refuses a tier the chosen model lacks', () => {
    expect(parse({ prompt: 'x', quality: '1080p' }).success).toBe(true);
    expect(parse({ prompt: 'x', quality: '8K' }).success).toBe(false);
  });
  it('takes whole seconds from 1 to 30, the widest range any studio model offers', () => {
    expect(parse({ prompt: 'x', durationSeconds: 1 }).success).toBe(true);
    expect(parse({ prompt: 'x', durationSeconds: 30 }).success).toBe(true);
    expect(parse({ prompt: 'x', durationSeconds: 0 }).success).toBe(false);
    expect(parse({ prompt: 'x', durationSeconds: 31 }).success).toBe(false);
    expect(parse({ prompt: 'x', durationSeconds: 6.5 }).success).toBe(false);
  });
  it('refuses a URL where a start frame asset id belongs', () => {
    expect(parse({ prompt: 'x', startFrameAssetId: 'https://cdn.example.com/frame.png' }).success).toBe(false);
  });
  it('refuses fields the mode does not take', () => {
    expect(parse({ prompt: 'x', videoPresetId: 'just-animate' }).success).toBe(false);
  });
  it('prices a video by its quality and duration, with no planning fee', () => {
    expect(video.pricing.renderSpec({ prompt: 'x', quality: 'pro', durationSeconds: 8 })).toEqual({
      kind: 'video',
      quality: 'pro',
      durationSeconds: 8,
    });
    expect(video.pricing.planningFee).toBe(false);
  });
  it('is studio-only, gated by the video entitlement, choosing between the studio video models', () => {
    expect(video.surfaces).toEqual({ allowed: ['studio'], default: 'studio' });
    expect(video.access.entitlement).toBe('video');
    expect(video.access.teaserEligible).toBe(false);
    expect(video.access.accountGuards).toEqual(['ai_consent', 'age']);
    expect(video.models).toEqual({
      allowed: ['kling-3-0-video', 'seedance-2-6', 'seedance-2-6-flash', 'seedance-2-5', 'grok-imagine-1-5'],
      default: 'kling-3-0-video',
    });
    expect(video.outputs).toEqual({ min: 1, max: 1, default: 1 });
    expect(video.regeneration).toEqual({ allowed: false, reason: expect.any(String) });
  });
  it('only moderates the prompt: video output is moderated upstream', () => {
    expect(video.moderation).toEqual({ textFields: ['prompt'], images: 'none', outputs: false });
  });
});
