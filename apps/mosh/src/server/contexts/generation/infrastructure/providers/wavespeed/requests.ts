import type { ImageRenderRequest, VideoRenderRequest } from '../contracts';
import type { ProviderTaskModule, RequestBuilder } from '../kit/provider-module';

function image(model: string): RequestBuilder<ImageRenderRequest> {
  return ({ prompt, referenceUrls, aspectRatio, resolution }) => {
    const edit = referenceUrls.length > 0;
    return {
      model: `${model}/${edit ? 'edit' : 'text-to-image'}`,
      input: {
        prompt,
        aspect_ratio: aspectRatio,
        resolution: resolution.toLowerCase(),
        ...(model !== 'openai/gpt-image-2' ? { output_format: 'png' } : {}),
        ...(model.startsWith('openai/') ? { quality: 'medium' } : {}),
        ...(edit ? { images: referenceUrls } : {}),
      },
    };
  };
}
export const waveSpeedImages: ProviderTaskModule['image'] = {
  'nano-banana-3': image('google/nano-banana-3'),
  'nano-banana-2': image('google/nano-banana-2'),
  'nano-banana-pro': image('google/nano-banana-pro'),
  'gpt-image-2': image('openai/gpt-image-2'),
  'gpt-image-2-5-flare': image('openai/gpt-image-2.5-flare'),
  'gpt-image-2-5-sunburst': image('openai/gpt-image-2.5-sunburst'),
  'gpt-image-2-6-flare': image('openai/gpt-image-2.6-flare'),
  'gpt-image-2-6-sunburst': image('openai/gpt-image-2.6-sunburst'),
};

function seedance(version: string): RequestBuilder<VideoRenderRequest> {
  return ({ prompt, quality, durationSeconds, startFrameUrl, aspectRatio }) => ({
    model: `bytedance/seedance-${version}/${startFrameUrl ? 'image-to-video' : 'text-to-video'}`,
    input: {
      prompt,
      duration: durationSeconds,
      resolution: quality,
      generate_audio: false,
      ...(!startFrameUrl || version.startsWith('2.0') ? { aspect_ratio: aspectRatio } : {}),
      ...(startFrameUrl ? { image: startFrameUrl } : {}),
    },
  });
}
export const waveSpeedVideos: ProviderTaskModule['video'] = {
  'seedance-2': seedance('2.0'),
  'seedance-2-fast': seedance('2.0-fast'),
  'seedance-2-5': seedance('2.5'),
  'seedance-2-6': seedance('2.6'),
  'seedance-2-6-flash': seedance('2.6-flash'),
};
