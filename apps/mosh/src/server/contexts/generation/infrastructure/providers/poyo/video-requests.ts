import type { VideoModelKey } from '../../../domain/models/model-keys';
import type { VideoRenderRequest } from '../contracts';
import type { RequestBuilder } from '../kit/provider-module';
import { grokImagineInput, klingInput, seedance25Input } from '../kit/video-requests';
export const POYO_VIDEO_REQUESTS: Partial<Record<VideoModelKey, RequestBuilder<VideoRenderRequest>>> = {
  'kling-3-0-video': (request) =>
    request.quality === '4K' ? { model: 'kling-3.0/4K', input: klingInput(request) } : null,
  'seedance-2-5': (request) => ({
    model: 'seedance-2.5',
    input: {
      ...seedance25Input(request),
      ...(request.startFrameUrl ? { image_urls: [request.startFrameUrl], aspect_ratio: 'auto' } : {}),
    },
  }),
  'grok-imagine-1-5': (request) => ({ model: 'grok-imagine-video-1.5', input: grokImagineInput(request) }),
};
