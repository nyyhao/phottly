import { describe, expect, it } from 'vitest';
import { VIDEO_STUDIO_MODEL_OPTIONS, fitVideoSettings, videoStudioModelOption } from './video-models';
describe('studio video models', () => {
  it('offers Kling, Seedance and Grok Imagine with their catalog tiers', () => {
    expect(VIDEO_STUDIO_MODEL_OPTIONS.map((option) => option.label)).toEqual([
      'Kling 3.0',
      'Seedance 2.6',
      'Seedance 2.6 Flash',
      'Seedance 2.5',
      'Grok Imagine 1.5',
    ]);
    expect(videoStudioModelOption('kling-3-0-video').durations).toEqual([6, 7, 8]);
    expect(videoStudioModelOption('seedance-2-5').qualities.map((q) => q.value)).toEqual([
      '480p',
      '720p',
      '1080p',
    ]);
    expect(videoStudioModelOption('grok-imagine-1-5').durations).toHaveLength(15);
  });
  it('keeps the quality and duration a new model offers', () => {
    expect(fitVideoSettings('grok-imagine-1-5', '720p', 10)).toEqual({ videoMode: '720p', videoDuration: 10 });
  });
  it('moves to the first quality and nearest duration a new model offers', () => {
    expect(fitVideoSettings('kling-3-0-video', '1080p', 15)).toEqual({ videoMode: 'std', videoDuration: 8 });
    expect(fitVideoSettings('seedance-2-5', 'std', 1)).toEqual({ videoMode: '480p', videoDuration: 4 });
  });
});
