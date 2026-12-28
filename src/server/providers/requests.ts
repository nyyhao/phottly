import type { Settings } from '@/lib/studio';
import type { Ratio } from '@/lib/catalog';
import { invalid } from '../errors';
import type { Json } from './http';

export type Render = Settings & { images: string[] };
export type ProviderRequest = { model: string; input: Json };
const isNano = (id: string) => id.startsWith('nano-banana-');
const isGpt = (id: string) => id.startsWith('gpt-image-');
const isSeedance = (id: string) => id.startsWith('seedance-');
const isWan = (id: string) => id.startsWith('wan-');
const isQwen = (id: string) => id.startsWith('qwen-image-');
const isVeo = (id: string) => id.startsWith('veo-');
const unsupported = (): never => invalid('This model is not available from this provider.');

// Ideogram accepts exact multiples of 32. Keep each size inside its advertised tier.
export function ideogramSize(r: Settings) {
  const edge = r.resolution === '4K' ? 4096 : r.resolution === '2K' ? 2048 : 1024;
  const [a = 1, b = 1] = r.ratio.split(':').map(Number);
  const unit = edge / Math.max(a, b);
  return { width: a * unit, height: b * unit };
}
export function dimensionString(r: Settings) {
  const { width, height } = ideogramSize(r);
  return width + 'x' + height;
}

export function waveSpeedRequest(r: Render): ProviderRequest {
  const { model, prompt, images, ratio, seconds, resolution } = r;
  const [image] = images;
  if (r.mode !== 'video') {
    if (isQwen(model)) {
      return {
        model: 'alibaba/' + model + (image ? '/edit' : '/text-to-image'),
        input: {
          prompt,
          aspect_ratio: ratio,
          resolution: resolution.toLowerCase(),
          ...(image ? { images } : {}),
        },
      };
    }
    if (model === 'ideogram-4-6') {
      return {
        model: 'ideogram-ai/ideogram-v4.6' + (image ? '/edit' : ''),
        input: {
          prompt,
          aspect_ratio: ratio,
          resolution: resolution.toLowerCase(),
          ...(image ? { image } : {}),
        },
      };
    }
    const root = isNano(model)
      ? `google/${model}`
      : isGpt(model)
        ? `openai/${model}`
        : model === 'flux-3.1-image'
          ? 'black-forest-labs/flux-3.1-image'
          : model === 'h3-image'
            ? 'minimax/h3-image'
            : model === 'seedream-5.5'
              ? 'bytedance/seedream-v5.5'
              : unsupported();
    const path = image ? '/edit' : model === 'seedream-5.5' ? '' : '/text-to-image';
    return {
      model: root + path,
      input: {
        prompt,
        aspect_ratio: ratio,
        resolution: resolution.toLowerCase(),
        output_format: 'png',
        ...(image ? { images } : {}),
      },
    };
  }
  const route: Record<string, string> = {
    'seedance-2': 'bytedance/seedance-2.0',
    'seedance-2-fast': 'bytedance/seedance-2.0-fast',
    'seedance-2.5': 'bytedance/seedance-2.5',
    'seedance-2.6': 'bytedance/seedance-2.6',
    'seedance-2.6-flash': 'bytedance/seedance-2.6-flash',
    'gemini-omni-1.2-flash': 'google/gemini-omni-1.2-flash',
    h3: 'minimax/h3',
    'wan-3.0': 'alibaba/wan-3.0',
    'wan-3.0-prime': 'alibaba/wan-3.0-prime',
    'ltx-2.5': 'lightricks/ltx-2.5',
    'happyhorse-1.1': 'alibaba/happyhorse-1.1',
    'ray-3.2': 'luma/ray-3.2',
    'kling-4.5': 'kwaivgi/kling-v4.5-preview',
    'flux-3.1-video': 'black-forest-labs/flux-3.1-video',
    'veo-3.1': 'google/veo3.1',
    'veo-3.1-fast': 'google/veo3.1-fast',
    'grok-imagine-video-1.5': 'x-ai/grok-imagine-video-v1.5',
  };
  const path = route[model] ?? unsupported();
  const takesRatio =
    !image ||
    isWan(model) ||
    model === 'gemini-omni-1.2-flash' ||
    isVeo(model) ||
    model === 'seedance-2' ||
    model === 'seedance-2-fast';
  return {
    model: path + (image ? '/image-to-video' : '/text-to-video'),
    input: {
      prompt,
      duration: seconds,
      resolution,
      ...(image ? { image } : {}),
      ...(model === 'ray-3.2' ? { size: ratio } : takesRatio ? { aspect_ratio: ratio } : {}),
      ...(isSeedance(model) || isVeo(model) || isWan(model) ? { generate_audio: false } : {}),
    },
  };
}

const sizeByRatio: Record<Ratio, [number, number]> = {
  '1:1': [1024, 1024],
  '3:4': [960, 1280],
  '4:3': [1280, 960],
  '16:9': [1536, 864],
  '9:16': [864, 1536],
  '2:3': [1024, 1536],
  '3:2': [1536, 1024],
};

export function falRequest(r: Render): ProviderRequest {
  const { model, prompt, images, ratio, seconds, resolution } = r;
  const [image] = images;
  const refs = image ? { image_urls: images } : {};
  const frame = image ? { image_url: image } : {};
  const direction = image ? 'image-to-video' : 'text-to-video';
  const aspect = { aspect_ratio: ratio };
  if (isNano(model)) {
    const root = model === 'nano-banana-3' ? 'google' : 'fal-ai';
    return {
      model: `${root}/${model}${image ? '/edit' : ''}`,
      input: { prompt, ...refs, ...aspect, resolution, output_format: 'png' },
    };
  }
  if (model === 'ideogram-4-6') {
    return {
      model: 'ideogram/v4.6' + (image ? '/edit' : ''),
      input: { prompt, ...frame, image_size: ideogramSize(r) },
    };
  }
  if (isWan(model)) {
    return {
      model: `alibaba/${model}/${direction}`,
      input: {
        prompt,
        duration: seconds,
        resolution,
        audio: false,
        ...aspect,
        ...(image ? { start_image_url: image } : {}),
      },
    };
  }
  if (model === 'gemini-omni-1.2-flash') {
    return {
      model: 'google/gemini-omni-flash/v1.2/' + direction,
      input: { prompt, ...frame, ...aspect, resolution, duration: seconds },
    };
  }
  if (isGpt(model) || model === 'seedream-5.5') {
    const root = isGpt(model)
      ? `openai/gpt-image-2.6/${model.endsWith('flare') ? 'flare' : 'sunburst'}`
      : 'bytedance/seedream/v5.5';
    const [width, height] = sizeByRatio[ratio];
    const factor = resolution === '2K' ? 2 : 1;
    return {
      model: root + (image ? '/edit' : '/text-to-image'),
      input: {
        prompt,
        ...refs,
        image_size: { width: width * factor, height: height * factor },
        output_format: 'png',
      },
    };
  }
  if (isSeedance(model)) {
    return {
      model: `bytedance/${model}/${direction}`,
      input: {
        prompt,
        ...frame,
        aspect_ratio: image ? 'auto' : ratio,
        resolution,
        duration: String(seconds),
        generate_audio: false,
      },
    };
  }
  if (model === 'kling-3' || model === 'kling-4.5') {
    const classic = model === 'kling-3';
    const root = classic
      ? `fal-ai/kling-video/v3/${resolution === '1080p' ? 'pro' : 'standard'}`
      : 'kling/v4.5-preview';
    return {
      model: `${root}/${direction}`,
      input: {
        prompt,
        ...(image ? { start_image_url: image } : aspect),
        ...(classic
          ? { duration: String(seconds), generate_audio: false }
          : { duration: seconds, resolution }),
      },
    };
  }
  if (isVeo(model)) {
    return {
      model: 'fal-ai/veo3.1' + (model.endsWith('fast') ? '/fast' : '') + (image ? '/image-to-video' : ''),
      input: { prompt, ...frame, ...aspect, resolution, duration: `${seconds}s`, generate_audio: false },
    };
  }
  if (model === 'h3-max') {
    return {
      model: `minimax/h3-max/${direction}`,
      input: {
        prompt,
        ...(image ? frame : aspect),
        resolution: resolution.toUpperCase(),
        duration: seconds,
        generate_audio: false,
      },
    };
  }
  return unsupported();
}

export function kieRequest(r: Render): ProviderRequest {
  const { model, prompt, images, ratio, seconds, resolution } = r;
  const [image] = images;
  const aspect = { aspect_ratio: ratio };
  if (isQwen(model)) {
    const tier = model.endsWith('pro') ? 'pro-' : '';
    return {
      model: 'qwen3/' + tier + (image ? 'image-to-image' : 'text-to-image'),
      input: { prompt, resolution, image_size: ratio, ...(image ? { image_urls: images } : {}) },
    };
  }
  if (model === 'ideogram-4-6-dev') {
    return {
      model: 'ideogram/v4-6-dev-' + (image ? 'edit' : 'text-to-image'),
      input: { prompt, image_size: ideogramSize(r), ...(image ? { image_url: image } : {}) },
    };
  }
  if (isWan(model)) {
    return {
      model: 'wan/3-0-video' + (model.endsWith('prime') ? '-prime' : ''),
      input: {
        prompt,
        resolution: resolution.toUpperCase(),
        duration: seconds,
        ...aspect,
        audio: false,
        ...(image ? { first_frame_url: image } : {}),
      },
    };
  }
  if (model.startsWith('ltx-2.5-')) {
    return {
      model:
        'ltx/2-5-' +
        (model.endsWith('fast') ? 'fast' : 'pro') +
        (image ? '-image-to-video' : '-text-to-video'),
      input: { prompt, resolution, duration: seconds, ...(image ? { image_url: image } : aspect) },
    };
  }
  if (isNano(model))
    return {
      model: model === 'nano-banana-2.1' ? 'nano-banana-2-1' : model,
      input: { prompt, ...aspect, resolution, image_input: images, output_format: 'jpg' },
    };
  if (isGpt(model)) {
    const family = model.startsWith('gpt-image-2.6-')
      ? model.replace('2.6-', '2-6/')
      : model.replace('2.5-', '2-5-');
    return {
      model: family + (image ? '-image-to-image' : '-text-to-image'),
      input: {
        prompt,
        ...aspect,
        ...(model.endsWith('economy') ? { output_format: 'png' } : { resolution }),
        ...(image ? { input_urls: images } : {}),
      },
    };
  }
  if (model === 'seedream-5.5') {
    return {
      model: `seedream/5-5-${image ? 'image' : 'text'}-to-image`,
      input: {
        prompt,
        ...aspect,
        size: resolution,
        output_format: 'png',
        ...(image ? { image_urls: images } : {}),
      },
    };
  }
  if (isSeedance(model)) {
    return {
      model: `bytedance/${model.replace('.', '-')}`,
      input: {
        prompt,
        aspect_ratio: image ? 'adaptive' : ratio,
        resolution,
        duration: seconds,
        generate_audio: false,
        ...(model.startsWith('seedance-2.6') || model === 'seedance-2.5' ? { web_search: false } : {}),
        ...(image ? { first_frame_url: image } : {}),
      },
    };
  }
  if (model === 'gemini-omni-1.2-flash') {
    return {
      model: 'google/gemini-omni-flash-1-2',
      input: {
        prompt,
        duration: seconds,
        resolution,
        ...aspect,
        ...(image ? { first_frame_url: image } : {}),
      },
    };
  }
  if (model === 'kling-4.5') {
    return {
      model: `kling-4.5-preview/${image ? 'image' : 'text'}-to-video`,
      input: { prompt, duration: seconds, resolution, ...(image ? { first_frame_url: image } : aspect) },
    };
  }
  if (model === 'kling-3') {
    return {
      model: 'kling-3.0/video',
      input: {
        prompt,
        duration: String(seconds),
        mode: resolution === '1080p' ? 'pro' : 'std',
        sound: false,
        multi_shots: false,
        ...(image ? { image_urls: images } : aspect),
      },
    };
  }
  if (model === 'grok-imagine-video-1.5') {
    return {
      model: 'grok-imagine-video-1-5-preview',
      input: {
        prompt,
        duration: seconds,
        resolution,
        image_urls: [],
        ...(image ? { first_frame_url: image } : aspect),
      },
    };
  }
  return unsupported();
}

export function poyoRequest(r: Render): ProviderRequest {
  const { model, prompt, images, ratio, seconds, resolution } = r;
  const refs = images.length ? { image_urls: images } : {};
  if (r.mode !== 'video') {
    if (model === 'ideogram-4-6') {
      return {
        model: images.length ? 'ideogram-v4.6-edit' : 'ideogram-v4.6',
        input: { prompt, ...refs, size: dimensionString(r) },
      };
    }
    const base = isQwen(model)
      ? model.replace('3.0', '3')
      : model === 'nano-banana-2'
        ? 'nano-banana-2-new'
        : model;
    const id =
      images.length && ['nano-banana-pro', 'nano-banana-2-new'].includes(base) ? base + '-edit' : base;
    return { model: id, input: { prompt, ...refs, size: ratio, resolution } };
  }
  if (isWan(model)) {
    const route = model.replace('wan-', 'wan') + (images.length ? '-image-to-video' : '-text-to-video');
    return {
      model: route,
      input: { prompt, resolution, duration: seconds, audio: false, aspect_ratio: ratio, ...refs },
    };
  }
  if (model.startsWith('ltx-2.5-')) {
    return {
      model,
      input: {
        prompt,
        resolution,
        duration: seconds,
        generate_audio: false,
        ...refs,
        aspect_ratio: images.length ? 'auto' : ratio,
      },
    };
  }
  if (model === 'flux-3.1-video') {
    return {
      model: images.length ? 'flux-3.1/image-to-video' : 'flux-3.1/text-to-video',
      input: { prompt, resolution, duration: seconds, ...refs, aspect_ratio: images.length ? 'auto' : ratio },
    };
  }
  const root = model === 'kling-4.5' ? 'kling-4.5-preview' : model;
  const aspect =
    images.length && model !== 'gemini-omni-1.2-flash'
      ? isSeedance(model)
        ? { aspect_ratio: 'auto' }
        : {}
      : { aspect_ratio: ratio };
  return {
    model: root,
    input: {
      prompt,
      duration: seconds,
      resolution,
      ...refs,
      ...aspect,
      ...(isSeedance(model) ? { generate_audio: false } : {}),
    },
  };
}

export function replicateRequest(r: Render): ProviderRequest {
  const { model, prompt, images, ratio, seconds, resolution } = r;
  const [image] = images;
  const input = { prompt, aspect_ratio: ratio };
  if (isNano(model))
    return {
      model: `google/${model}`,
      input: { ...input, resolution, image_input: images, output_format: 'png' },
    };
  if (model === 'flux-3.1-image')
    return {
      model: 'black-forest-labs/flux-3.1-image',
      input: { ...input, resolution: resolution.toLowerCase(), images, output_format: 'png' },
    };
  if (isSeedance(model) || isVeo(model))
    return {
      model: `${isVeo(model) ? 'google' : 'bytedance'}/${model}`,
      input: { ...input, resolution, duration: seconds, generate_audio: false, ...(image ? { image } : {}) },
    };
  return unsupported();
}

export function runwayRequest(r: Render): ProviderRequest {
  const { model, prompt, images, ratio, seconds } = r;
  const [image] = images;
  const sizes: Partial<Record<Ratio, string>> = {
    '1:1': '1024:1024',
    '3:4': '1080:1440',
    '4:3': '1440:1080',
    '16:9': '1280:720',
    '9:16': '720:1280',
  };
  const input: Json = { model, promptText: prompt, ratio: sizes[ratio] };
  if (r.mode === 'video')
    return {
      model: image ? 'image_to_video' : 'text_to_video',
      input: { ...input, duration: seconds, ...(image ? { promptImage: image } : {}) },
    };
  return {
    model: 'text_to_image',
    input: { ...input, ...(image ? { referenceImages: images.map((uri) => ({ uri })) } : {}) },
  };
}

export function bflRequest(r: Render): ProviderRequest {
  const { model, prompt, images, ratio, seconds, resolution } = r;
  if (r.mode === 'video') {
    return {
      model,
      input: {
        prompt,
        duration: seconds,
        resolution: resolution === '1080p' ? 'fhd' : 'hd',
        ...(images[0] ? { start_frame: images[0] } : { aspect_ratio: ratio }),
      },
    };
  }
  return {
    model,
    input: {
      prompt,
      resolution: resolution.toLowerCase(),
      aspect_ratio: ratio,
      output_format: 'png',
      ...(images.length ? { images } : {}),
    },
  };
}
