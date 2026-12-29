import { describe, expect, it } from 'vitest';
import { definition as createVideo } from './definition';
const parse = (input: unknown) => createVideo.input.schema.safeParse(input);
describe('create_video input', () => {
  it('accepts a prompt, an aspect ratio, a quality, a duration and a start frame', () => {
    const result = parse({
      prompt: '  drone shot over the city  ',
      aspectRatio: '9:16',
      quality: '1080p',
      durationSeconds: 12,
      startFrameAssetId: '0190a000-0000-7000-8000-000000000001',
    });
    expect(result.success && result.data).toEqual({
      prompt: 'drone shot over the city',
      aspectRatio: '9:16',
      quality: '1080p',
      durationSeconds: 12,
      startFrameAssetId: '0190a000-0000-7000-8000-000000000001',
    });
  });
  it('defaults aspect ratio, quality and duration to Kling-shaped values', () => {
    const result = parse({ prompt: 'a car driving at night' });
    expect(result.success && result.data).toEqual({
      prompt: 'a car driving at night',
      aspectRatio: '16:9',
      quality: 'std',
      durationSeconds: 6,
    });
  });
  it('refuses an empty prompt', () => {
    expect(parse({ prompt: '' }).success).toBe(false);
  });
  it('refuses a prompt longer than 4000 characters', () => {
    expect(parse({ prompt: 'a'.repeat(4001) }).success).toBe(false);
  });
  it('refuses a ratio outside the roster union', () => {
    expect(parse({ prompt: 'x', aspectRatio: '2:3' }).success).toBe(false);
  });
  it('refuses a quality outside the roster union', () => {
    expect(parse({ prompt: 'x', quality: '2K' }).success).toBe(false);
  });
  it('refuses a duration outside the roster union', () => {
    expect(parse({ prompt: 'x', durationSeconds: 3 }).success).toBe(false);
    expect(parse({ prompt: 'x', durationSeconds: 30 }).success).toBe(true);
    expect(parse({ prompt: 'x', durationSeconds: 31 }).success).toBe(false);
  });
  it('does not silently fall back to a default when a duration is out of range', () => {
    expect(parse({ prompt: 'x', durationSeconds: 0 }).success).toBe(false);
  });
  it('refuses a URL where a start frame asset id belongs', () => {
    expect(parse({ prompt: 'x', startFrameAssetId: 'https://cdn.example.com/frame.png' }).success).toBe(false);
  });
  it('refuses fields the mode does not take', () => {
    expect(parse({ prompt: 'x', mode: 'std' }).success).toBe(false);
  });
  it('prices a video by its quality and duration, with no planning fee', () => {
    expect(
      createVideo.pricing.renderSpec({ prompt: 'x', aspectRatio: '16:9', quality: '4K', durationSeconds: 8 }),
    ).toEqual({
      kind: 'video',
      quality: '4K',
      durationSeconds: 8,
    });
    expect(createVideo.pricing.planningFee).toBe(false);
  });
  it('is open to paid plans, across create and workflow surfaces, with several render models', () => {
    expect(createVideo.lifecycle).toBe('active');
    expect(createVideo.access.entitlement).toBe('video');
    expect(createVideo.surfaces).toEqual({ allowed: ['create', 'workflow'], default: 'create' });
    expect(createVideo.models).toEqual({
      allowed: [
        'kling-3-0-video',
        'seedance-2',
        'seedance-2-fast',
        'seedance-2-5',
        'seedance-2-6',
        'seedance-2-6-flash',
      ],
      default: 'kling-3-0-video',
    });
    expect(createVideo.regeneration).toEqual({ allowed: false, reason: expect.any(String) });
  });
  it('only moderates the prompt: video output is moderated upstream', () => {
    expect(createVideo.moderation).toEqual({ textFields: ['prompt'], images: 'none', outputs: false });
  });
});
