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
export const KIE_IMAGE_REQUESTS: Partial<Record<ImageModelKey, RequestBuilder<ImageRenderRequest>>> = {
  'nano-banana-2': nanoBanana2,
  'nano-banana-2-lite': nanoBanana2Lite,
  'nano-banana-pro': nanoBananaPro,
  'gpt-image-2': gptImage2,
  'gpt-image-2-5-flare': (request) => gptImage25(request, 'gpt-image-2-5-flare'),
  'gpt-image-2-5-sunburst': (request) => gptImage25(request, 'gpt-image-2-5-sunburst'),
  'seedream-5-pro': seedream5Pro,
};
const NANO_BANANA_2_MAX_REFERENCES = 14;
function nanoBanana2(request: ImageRenderRequest): ProviderRequest {
  return {
    model: 'nano-banana-2',
    input: {
      prompt: request.prompt,
      image_input: request.referenceUrls.slice(0, NANO_BANANA_2_MAX_REFERENCES),
      aspect_ratio: orAuto(request.aspectRatio),
      google_search: false,
      resolution: request.resolution,
      output_format: 'jpg',
    },
  };
}
const NANO_BANANA_2_LITE_MAX_REFERENCES = 10;
const NANO_BANANA_2_LITE_MAX_PROMPT_LENGTH = 20000;
function nanoBanana2Lite(request: ImageRenderRequest): ProviderRequest {
  const references = request.referenceUrls.slice(0, NANO_BANANA_2_LITE_MAX_REFERENCES);
  return {
    model: 'nano-banana-2-lite',
    input: {
      prompt: request.prompt.slice(0, NANO_BANANA_2_LITE_MAX_PROMPT_LENGTH),
      aspect_ratio: nanoBanana2LiteSize(request.aspectRatio),
      ...(references.length > 0 ? { image_urls: references } : {}),
    },
  };
}
const NANO_BANANA_PRO_MAX_REFERENCES = 8;
function nanoBananaPro(request: ImageRenderRequest): ProviderRequest {
  return {
    model: 'nano-banana-pro',
    input: {
      prompt: request.prompt,
      image_input: request.referenceUrls.slice(0, NANO_BANANA_PRO_MAX_REFERENCES),
      aspect_ratio: orAuto(request.aspectRatio),
      resolution: request.resolution,
      output_format: 'jpg',
    },
  };
}
const GPT_IMAGE_2_MAX_REFERENCES = 8;
const GPT_IMAGE_2_MAX_PROMPT_LENGTH = 20000;
function gptImage2(request: ImageRenderRequest): ProviderRequest {
  const references = request.referenceUrls.slice(0, GPT_IMAGE_2_MAX_REFERENCES);
  const isEdit = references.length > 0;
  const aspectRatio = gptImage2AspectRatio(request.aspectRatio);
  return {
    model: isEdit ? 'gpt-image-2-image-to-image' : 'gpt-image-2-text-to-image',
    input: {
      prompt: request.prompt.slice(0, GPT_IMAGE_2_MAX_PROMPT_LENGTH),
      ...(isEdit ? { input_urls: references } : {}),
      aspect_ratio: aspectRatio,
      resolution: gptImage2Resolution(request.resolution, aspectRatio),
    },
  };
}
const GPT_IMAGE_25_MAX_REFERENCES = 16;
const GPT_IMAGE_25_MAX_PROMPT_LENGTH = 20000;
const GPT_IMAGE_25_T2I_SIZES = new Set(['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16', '21:9']);
const GPT_IMAGE_25_I2I_SIZES = new Set([
  'auto',
  '1:1',
  '3:2',
  '2:3',
  '4:3',
  '3:4',
  '5:4',
  '4:5',
  '16:9',
  '9:16',
  '21:9',
]);
const GPT_IMAGE_25_T2I_NEAREST: Readonly<Record<string, string>> = { '4:5': '3:4', '5:4': '4:3' };
function gptImage25AspectRatio(size: string, isEdit: boolean): string {
  const validSizes = isEdit ? GPT_IMAGE_25_I2I_SIZES : GPT_IMAGE_25_T2I_SIZES;
  if (validSizes.has(size)) return size;
  return (!isEdit && GPT_IMAGE_25_T2I_NEAREST[size]) || 'auto';
}
function gptImage25(request: ImageRenderRequest, model: string): ProviderRequest {
  const references = request.referenceUrls.slice(0, GPT_IMAGE_25_MAX_REFERENCES);
  const isEdit = references.length > 0;
  const size = gptImage25Size(request.aspectRatio);
  return {
    model: `${model}-${isEdit ? 'image-to-image' : 'text-to-image'}`,
    input: {
      prompt: request.prompt.slice(0, GPT_IMAGE_25_MAX_PROMPT_LENGTH),
      ...(isEdit ? { input_urls: references } : {}),
      aspect_ratio: gptImage25AspectRatio(size, isEdit),
      resolution: gptImage25Resolution(request.resolution, size),
    },
  };
}
const SEEDREAM_5_PRO_MAX_REFERENCES = 10;
const SEEDREAM_5_PRO_MAX_PROMPT_LENGTH = 5000;
function seedream5Pro(request: ImageRenderRequest): ProviderRequest {
  const references = request.referenceUrls.slice(0, SEEDREAM_5_PRO_MAX_REFERENCES);
  const hasReferences = references.length > 0;
  return {
    model: hasReferences ? 'seedream/5-pro-image-to-image' : 'seedream/5-pro-text-to-image',
    input: {
      prompt: request.prompt.slice(0, SEEDREAM_5_PRO_MAX_PROMPT_LENGTH),
      aspect_ratio: SEEDREAM_5_PRO_SIZE,
      quality: 'high',
      output_format: SEEDREAM_5_PRO_OUTPUT_FORMAT,
      ...(hasReferences ? { image_urls: references, nsfw_checker: true } : {}),
    },
  };
}
