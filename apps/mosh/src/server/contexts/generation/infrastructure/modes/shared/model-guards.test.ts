import { describe, expect, it } from 'vitest';
import { isImageModel, isVideoModel } from './model-guards';
describe('model-guards', () => {
  it('recognizes image models and rejects everything else', () => {
    expect(isImageModel('nano-banana-2')).toBe(true);
    expect(isImageModel('gpt-image-2-5-flare')).toBe(true);
    expect(isImageModel('kling-3-0-video')).toBe(false);
    expect(isImageModel('not-a-model')).toBe(false);
  });
  it('recognizes video models and rejects everything else', () => {
    expect(isVideoModel('kling-3-0-video')).toBe(true);
    expect(isVideoModel('seedance-2')).toBe(true);
    expect(isVideoModel('nano-banana-2')).toBe(false);
    expect(isVideoModel('not-a-model')).toBe(false);
  });
});
