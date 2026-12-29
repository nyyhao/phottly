import { expect, describe, it } from 'vitest';
import { initialSettings, firstMode } from './available-settings';
import { INITIAL_COMPOSER_SETTINGS } from './composer-spec';
describe('Studio with partial provider support', () => {
  it('starts on Free mode if no planning provider is available', () => {
    expect(firstMode((key) => key === 'custom_scene' || key === 'edit')).toBe('custom');
    expect(firstMode(() => false)).toBeUndefined();
  });
  it('selects a supported image, video and quality without mutating defaults', () => {
    const state = initialSettings((_key, model) => model === 'nano-banana-3' || model === 'seedance-2-6');
    expect(state.custom.renderModel).toBe('nano-banana-3');
    expect(state.video.videoModel).toBe('seedance-2-6');
    expect(state.video.videoMode).toBe('720p');
    expect(INITIAL_COMPOSER_SETTINGS.video.videoModel).toBe('kling-3-0-video');
  });
});
