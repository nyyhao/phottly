import type { ImageRenderRequest, VideoRenderRequest } from '../contracts';
import type { ProviderTaskModule, RequestBuilder } from '../kit/provider-module';

function nano(model: string): RequestBuilder<ImageRenderRequest> {
  return ({ prompt, referenceUrls, aspectRatio, resolution }) => {
    const edit = referenceUrls.length > 0;
    return {
      model: model + (edit ? '/edit' : ''),
      input: {
        prompt,
        aspect_ratio: aspectRatio,
        resolution,
        output_format: 'png',
        ...(edit ? { image_urls: referenceUrls } : {}),
      },
    };
  };
}
const dimensions: Record<string, [number, number]> = {
  '1:1': [1024, 1024],
  '3:4': [960, 1280],
  '4:3': [1280, 960],
  '16:9': [1536, 864],
  '9:16': [864, 1536],
  '2:3': [1024, 1536],
  '3:2': [1536, 1024],
  '4:5': [1024, 1280],
  '5:4': [1280, 1024],
  '21:9': [1568, 672],
};
function gpt(variant: 'sunburst' | 'flare'): RequestBuilder<ImageRenderRequest> {
  return ({ prompt, referenceUrls, aspectRatio, resolution }) => {
    const edit = referenceUrls.length > 0;
    const size = dimensions[aspectRatio];
    if (!size || resolution === '4K') return null;
    const scale = resolution === '2K' ? 2 : 1;
    return {
      model: `openai/gpt-image-2.6/${variant}/${edit ? 'edit' : 'text-to-image'}`,
      input: {
        prompt,
        image_size: { width: size[0] * scale, height: size[1] * scale },
        quality: 'medium',
        output_format: 'png',
        ...(edit ? { image_urls: referenceUrls } : {}),
      },
    };
  };
}
export const falImages: ProviderTaskModule['image'] = {
  'nano-banana-3': nano('google/nano-banana-3'),
  'nano-banana-2': nano('fal-ai/nano-banana-2'),
  'nano-banana-pro': nano('fal-ai/nano-banana-pro'),
  'gpt-image-2-6-flare': gpt('flare'),
  'gpt-image-2-6-sunburst': gpt('sunburst'),
};
function seedance(version: string): RequestBuilder<VideoRenderRequest> {
  return ({ prompt, quality, durationSeconds, startFrameUrl, aspectRatio }) => ({
    model: `bytedance/seedance-${version}/${startFrameUrl ? 'image-to-video' : 'text-to-video'}`,
    input: {
      prompt,
      duration: String(durationSeconds),
      resolution: quality,
      generate_audio: false,
      ...(startFrameUrl ? { image_url: startFrameUrl, aspect_ratio: 'auto' } : { aspect_ratio: aspectRatio }),
    },
  });
}
export const falVideos: ProviderTaskModule['video'] = {
  'kling-3-0-video': ({ prompt, quality, durationSeconds, startFrameUrl, aspectRatio }) => {
    if (quality !== 'std' && quality !== 'pro') return null;
    const tier = quality === 'pro' ? 'pro' : 'standard';
    return {
      model: `fal-ai/kling-video/v3/${tier}/${startFrameUrl ? 'image-to-video' : 'text-to-video'}`,
      input: {
        prompt,
        duration: String(durationSeconds),
        generate_audio: false,
        ...(startFrameUrl ? { start_image_url: startFrameUrl } : { aspect_ratio: aspectRatio }),
      },
    };
  },
  'seedance-2-5': seedance('2.5'),
  'seedance-2-6': seedance('2.6'),
};
