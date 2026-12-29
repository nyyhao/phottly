import type { VideoModelKey } from '../../../domain/models/model-keys';
import type { VideoRenderRequest } from '../contracts';
import type { RequestBuilder } from '../kit/provider-module';
import { grokImagineInput, klingInput, seedance25Input, seedanceInput } from '../kit/video-requests';
export const KIE_VIDEO_REQUESTS: Partial<Record<VideoModelKey, RequestBuilder<VideoRenderRequest>>> = {
  'kling-3-0-video': (request) => ({ model: 'kling-3.0/video', input: klingInput(request) }),
  'seedance-2': (request) => ({ model: 'bytedance/seedance-2', input: seedanceInput('seedance-2', request) }),
  'seedance-2-fast': (request) => ({
    model: 'bytedance/seedance-2-fast',
    input: seedanceInput('seedance-2-fast', request),
  }),
  'seedance-2-5': (request) => ({
    model: 'bytedance/seedance-2-5',
    input: {
      ...seedance25Input(request),
      web_search: false,
      ...(request.startFrameUrl ? { first_frame_url: request.startFrameUrl } : {}),
    },
  }),
  'grok-imagine-1-5': (request) => ({ model: 'grok-imagine-video-1-5-preview', input: grokImagineInput(request) }),
};
