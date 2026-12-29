import { describe, expect, it } from 'vitest';
import type { VideoModelKey } from '../../domain/models/model-keys';
import type { VideoRenderRequest } from './contracts';
import { KIE_VIDEO_REQUESTS } from './kie/video-requests';
import type { ProviderRequest } from './kit/provider-module';
import { POYO_VIDEO_REQUESTS } from './poyo/video-requests';
function buildVideoProviderRequest(
  key: VideoModelKey,
  request: VideoRenderRequest,
): {
  poyo: ProviderRequest | null;
  kie: ProviderRequest;
} {
  return { poyo: POYO_VIDEO_REQUESTS[key]?.(request) ?? null, kie: KIE_VIDEO_REQUESTS[key]!(request)! };
}
function request(overrides: Partial<VideoRenderRequest> = {}): VideoRenderRequest {
  return {
    prompt: 'a fox runs',
    startFrameUrl: null,
    aspectRatio: '9:16',
    quality: 'std',
    durationSeconds: 6,
    ...overrides,
  };
}
describe('kling-3-0-video', () => {
  it('runs std on Kie only, with no PoYo leg', () => {
    const { poyo, kie } = buildVideoProviderRequest('kling-3-0-video', request({ quality: 'std' }));
    expect(poyo).toBeNull();
    expect(kie).toEqual({
      model: 'kling-3.0/video',
      input: {
        prompt: 'a fox runs',
        mode: 'std',
        duration: '6',
        sound: false,
        multi_shots: false,
        aspect_ratio: '9:16',
      },
    });
  });
  it('runs pro on Kie only', () => {
    const { poyo, kie } = buildVideoProviderRequest('kling-3-0-video', request({ quality: 'pro' }));
    expect(poyo).toBeNull();
    expect(kie.input.mode).toBe('pro');
  });
  it('runs 4K on PoYo and Kie with the same input, cheaper leg first', () => {
    const { poyo, kie } = buildVideoProviderRequest('kling-3-0-video', request({ quality: '4K' }));
    expect(poyo).not.toBeNull();
    expect(poyo?.model).toBe('kling-3.0/4K');
    expect(kie.model).toBe('kling-3.0/video');
    expect(poyo?.input).toEqual(kie.input);
    expect(kie.input.mode).toBe('4K');
  });
  it('sends a single-element image_urls array and drops aspect_ratio when a start frame is given', () => {
    const { kie } = buildVideoProviderRequest(
      'kling-3-0-video',
      request({ startFrameUrl: 'https://ref/start.png' }),
    );
    expect(kie.input.image_urls).toEqual(['https://ref/start.png']);
    expect(kie.input).not.toHaveProperty('aspect_ratio');
  });
  it('maps duration 7 and 8, and defaults any other value to 6', () => {
    expect(buildVideoProviderRequest('kling-3-0-video', request({ durationSeconds: 7 })).kie.input.duration).toBe(
      '7',
    );
    expect(buildVideoProviderRequest('kling-3-0-video', request({ durationSeconds: 8 })).kie.input.duration).toBe(
      '8',
    );
    expect(buildVideoProviderRequest('kling-3-0-video', request({ durationSeconds: 10 })).kie.input.duration).toBe(
      '6',
    );
  });
  it('defaults an unrecognized quality tier to std', () => {
    const { kie } = buildVideoProviderRequest('kling-3-0-video', request({ quality: '1080p' }));
    expect(kie.input.mode).toBe('std');
  });
  it('truncates the prompt to 5000 chars', () => {
    const { kie } = buildVideoProviderRequest('kling-3-0-video', request({ prompt: 'a'.repeat(6000) }));
    expect((kie.input.prompt as string).length).toBe(5000);
  });
});
describe('seedance-2 / seedance-2-fast', () => {
  it('runs on Kie only, with the bytedance model id', () => {
    const { poyo, kie } = buildVideoProviderRequest('seedance-2', request({ quality: '720p' }));
    expect(poyo).toBeNull();
    expect(kie).toEqual({
      model: 'bytedance/seedance-2',
      input: {
        prompt: 'a fox runs',
        aspect_ratio: '9:16',
        duration: 6,
        resolution: '720p',
        generate_audio: false,
        web_search: false,
      },
    });
  });
  it('rejects an unoffered ratio, defaulting to 9:16', () => {
    const { kie } = buildVideoProviderRequest('seedance-2', request({ aspectRatio: '2:1' }));
    expect(kie.input.aspect_ratio).toBe('9:16');
  });
  it('clamps duration to the 4-15s range', () => {
    expect(buildVideoProviderRequest('seedance-2', request({ durationSeconds: 1 })).kie.input.duration).toBe(4);
    expect(buildVideoProviderRequest('seedance-2', request({ durationSeconds: 30 })).kie.input.duration).toBe(15);
  });
  it('falls back an unoffered resolution to 720p for seedance-2', () => {
    const { kie } = buildVideoProviderRequest('seedance-2', request({ quality: 'std' }));
    expect(kie.input.resolution).toBe('720p');
  });
  it('never offers 1080p for the fast variant, falling back to 720p', () => {
    const { kie } = buildVideoProviderRequest('seedance-2-fast', request({ quality: '1080p' }));
    expect(kie.model).toBe('bytedance/seedance-2-fast');
    expect(kie.input.resolution).toBe('720p');
  });
  it('allows 1080p for the non-fast variant', () => {
    const { kie } = buildVideoProviderRequest('seedance-2', request({ quality: '1080p' }));
    expect(kie.input.resolution).toBe('1080p');
  });
  it('sends first_frame_url only when a start frame is given', () => {
    const withFrame = buildVideoProviderRequest('seedance-2', request({ startFrameUrl: 'https://ref/start.png' }));
    expect(withFrame.kie.input.first_frame_url).toBe('https://ref/start.png');
    const withoutFrame = buildVideoProviderRequest('seedance-2', request());
    expect(withoutFrame.kie.input).not.toHaveProperty('first_frame_url');
  });
});
describe('seedance-2-5', () => {
  it('runs on PoYo and Kie with the same shared fields', () => {
    const request_ = request({ quality: '1080p', durationSeconds: 20 });
    const poyo = POYO_VIDEO_REQUESTS['seedance-2-5']!(request_);
    const kie = KIE_VIDEO_REQUESTS['seedance-2-5']!(request_);
    expect(poyo).toEqual({
      model: 'seedance-2.5',
      input: {
        prompt: 'a fox runs',
        aspect_ratio: '9:16',
        duration: 20,
        resolution: '1080p',
        generate_audio: false,
      },
    });
    expect(kie).toEqual({
      model: 'bytedance/seedance-2-5',
      input: {
        prompt: 'a fox runs',
        aspect_ratio: '9:16',
        duration: 20,
        resolution: '1080p',
        generate_audio: false,
        web_search: false,
      },
    });
  });
  it("sends the start frame in each provider's own field, PoYo with the frame's ratio", () => {
    const request_ = request({ quality: '720p', startFrameUrl: 'https://ref/start.png' });
    const poyo = POYO_VIDEO_REQUESTS['seedance-2-5']!(request_)!;
    expect(poyo.input.image_urls).toEqual(['https://ref/start.png']);
    expect(poyo.input.aspect_ratio).toBe('auto');
    expect(poyo.input).not.toHaveProperty('first_frame_url');
    const kie = KIE_VIDEO_REQUESTS['seedance-2-5']!(request_)!;
    expect(kie.input.first_frame_url).toBe('https://ref/start.png');
    expect(kie.input).not.toHaveProperty('image_urls');
  });
  it('clamps duration to 4-30s and falls back an unoffered resolution to 720p', () => {
    const short = KIE_VIDEO_REQUESTS['seedance-2-5']!(request({ durationSeconds: 1, quality: 'std' }))!;
    expect(short.input.duration).toBe(4);
    expect(short.input.resolution).toBe('720p');
    expect(KIE_VIDEO_REQUESTS['seedance-2-5']!(request({ durationSeconds: 45 }))!.input.duration).toBe(30);
  });
});
describe('grok-imagine-1-5', () => {
  it('runs on PoYo and Kie with the same body under their own model ids', () => {
    const request_ = request({ quality: '480p', durationSeconds: 10 });
    const poyo = POYO_VIDEO_REQUESTS['grok-imagine-1-5']!(request_)!;
    const kie = KIE_VIDEO_REQUESTS['grok-imagine-1-5']!(request_)!;
    expect(poyo.model).toBe('grok-imagine-video-1.5');
    expect(kie.model).toBe('grok-imagine-video-1-5-preview');
    expect(kie.input).toEqual({ prompt: 'a fox runs', resolution: '480p', duration: 10, aspect_ratio: '9:16' });
    expect(poyo.input).toEqual(kie.input);
  });
  it('sends one start frame and no aspect_ratio when a frame is given', () => {
    const { input } = KIE_VIDEO_REQUESTS['grok-imagine-1-5']!(
      request({ startFrameUrl: 'https://ref/start.png' }),
    )!;
    expect(input.image_urls).toEqual(['https://ref/start.png']);
    expect(input).not.toHaveProperty('aspect_ratio');
  });
  it('clamps duration to 1-15s and truncates the prompt to 4096 chars', () => {
    const { input } = KIE_VIDEO_REQUESTS['grok-imagine-1-5']!(
      request({ durationSeconds: 40, prompt: 'a'.repeat(5000) }),
    )!;
    expect(input.duration).toBe(15);
    expect((input.prompt as string).length).toBe(4096);
  });
});
