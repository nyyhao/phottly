import type { ImageModelKey } from '../../../domain/models/model-keys';
import type { ImageRenderRequest } from '../contracts';
import type { ProviderRequest, RequestBuilder } from '../kit/provider-module';
import {
  gptImage25Resolution,
  gptImage25Size,
  gptImage2AspectRatio,
  gptImage2Resolution,
  nanoBanana2LiteSize,
  orAuto,
  SEEDREAM_5_PRO_OUTPUT_FORMAT,
  SEEDREAM_5_PRO_SIZE,
} from '../kit/requests';
export const POYO_IMAGE_REQUESTS: Partial<Record<ImageModelKey, RequestBuilder<ImageRenderRequest>>> = {
  'nano-banana-2': nanoBanana2,
  'nano-banana-2-lite': nanoBanana2Lite,
  'nano-banana-pro': nanoBananaPro,
  'gpt-image-2': gptImage2,
  'gpt-image-2-5-flare': (request) => gptImage25(request, 'gpt-image-2.5-flare'),
  'gpt-image-2-5-sunburst': (request) => gptImage25(request, 'gpt-image-2.5-sunburst'),
  'seedream-5-pro': seedream5Pro,
};
const NANO_BANANA_2_MAX_REFERENCES = 14;
const NANO_BANANA_2_SIZES = new Set([
  '1:1',
  '2:3',
  '3:2',
  '3:4',
  '4:3',
  '4:5',
  '5:4',
  '9:16',
  '16:9',
  '21:9',
  '4:1',
  '1:4',
  '8:1',
  '1:8',
]);
function nanoBanana2(request: ImageRenderRequest): ProviderRequest {
  const references = request.referenceUrls.slice(0, NANO_BANANA_2_MAX_REFERENCES);
  const hasReferences = references.length > 0;
  const aspectRatio = orAuto(request.aspectRatio);
  return {
    model: hasReferences ? 'nano-banana-2-new-edit' : 'nano-banana-2-new',
    input: {
      prompt: request.prompt,
      size: NANO_BANANA_2_SIZES.has(aspectRatio) ? aspectRatio : '1:1',
      google_search: false,
      resolution: request.resolution,
      ...(hasReferences ? { image_urls: references } : {}),
    },
  };
}
const NANO_BANANA_2_LITE_MAX_REFERENCES = 14;
function nanoBanana2Lite(request: ImageRenderRequest): ProviderRequest {
  const references = request.referenceUrls.slice(0, NANO_BANANA_2_LITE_MAX_REFERENCES);
  const hasReferences = references.length > 0;
  return {
    model: hasReferences ? 'nano-banana-2-lite-edit' : 'nano-banana-2-lite',
    input: {
      prompt: request.prompt,
      size: nanoBanana2LiteSize(request.aspectRatio),
      ...(hasReferences ? { image_urls: references } : {}),
    },
  };
}
const NANO_BANANA_PRO_MAX_REFERENCES = 8;
const NANO_BANANA_PRO_SIZES = new Set(['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9']);
function nanoBananaPro(request: ImageRenderRequest): ProviderRequest {
  const references = request.referenceUrls.slice(0, NANO_BANANA_PRO_MAX_REFERENCES);
  const hasReferences = references.length > 0;
  const aspectRatio = orAuto(request.aspectRatio);
  return {
    model: hasReferences ? 'nano-banana-pro-edit' : 'nano-banana-pro',
    input: {
      prompt: request.prompt,
      size: NANO_BANANA_PRO_SIZES.has(aspectRatio) ? aspectRatio : 'auto',
      resolution: request.resolution,
      output_format: 'jpg',
      enable_web_search: false,
      ...(hasReferences ? { image_urls: references } : {}),
    },
  };
}
const GPT_IMAGE_2_MAX_REFERENCES = 8;
const GPT_IMAGE_2_MAX_PROMPT_LENGTH = 20000;
const GPT_IMAGE_2_QUALITY = 'low';
function gptImage2(request: ImageRenderRequest): ProviderRequest {
  const references = request.referenceUrls.slice(0, GPT_IMAGE_2_MAX_REFERENCES);
  const isEdit = references.length > 0;
  const aspectRatio = gptImage2AspectRatio(request.aspectRatio);
  return {
    model: isEdit ? 'gpt-image-2-edit' : 'gpt-image-2',
    input: {
      prompt: request.prompt.slice(0, GPT_IMAGE_2_MAX_PROMPT_LENGTH),
      ...(isEdit ? { image_urls: references } : {}),
      quality: GPT_IMAGE_2_QUALITY,
      size: aspectRatio,
      resolution: gptImage2Resolution(request.resolution, aspectRatio),
    },
  };
}
const GPT_IMAGE_25_MAX_REFERENCES = 16;
const GPT_IMAGE_25_MAX_PROMPT_LENGTH = 32000;
const GPT_IMAGE_25_QUALITY = 'low';
function gptImage25(request: ImageRenderRequest, model: string): ProviderRequest {
  const references = request.referenceUrls.slice(0, GPT_IMAGE_25_MAX_REFERENCES);
  const isEdit = references.length > 0;
  const size = gptImage25Size(request.aspectRatio);
  return {
    model,
    input: {
      prompt: request.prompt.slice(0, GPT_IMAGE_25_MAX_PROMPT_LENGTH),
      ...(isEdit ? { image_urls: references } : {}),
      quality: GPT_IMAGE_25_QUALITY,
      size,
      resolution: gptImage25Resolution(request.resolution, size),
    },
  };
}
const SEEDREAM_5_PRO_MAX_REFERENCES = 10;
function seedream5Pro(request: ImageRenderRequest): ProviderRequest {
  const references = request.referenceUrls.slice(0, SEEDREAM_5_PRO_MAX_REFERENCES);
  const hasReferences = references.length > 0;
  return {
    model: hasReferences ? 'seedream-5.0-pro-edit' : 'seedream-5.0-pro',
    input: {
      prompt: request.prompt,
      size: SEEDREAM_5_PRO_SIZE,
      resolution: '2K',
      output_format: SEEDREAM_5_PRO_OUTPUT_FORMAT,
      ...(hasReferences ? { image_urls: references, enable_safety_checker: true } : {}),
    },
  };
}
