export const providers = {
  wavespeed: { name: 'WaveSpeed', key: 'WAVESPEED_API_KEY', url: 'https://wavespeed.ai' },
  fal: { name: 'fal', key: 'FAL_KEY', url: 'https://fal.ai' },
  kie: { name: 'Kie.ai', key: 'KIE_API_KEY', url: 'https://kie.ai' },
  replicate: { name: 'Replicate', key: 'REPLICATE_API_TOKEN', url: 'https://replicate.com' },
  poyo: { name: 'PoYo', key: 'POYO_API_KEY', url: 'https://poyo.ai' },
  openai: { name: 'OpenAI', key: 'OPENAI_API_KEY', url: 'https://platform.openai.com' },
  google: { name: 'Google AI', key: 'GEMINI_API_KEY', url: 'https://aistudio.google.com' },
  ideogram: { name: 'Ideogram', key: 'IDEOGRAM_API_KEY', url: 'https://developer.ideogram.ai' },
  bfl: { name: 'Black Forest Labs', key: 'BFL_API_KEY', url: 'https://bfl.ai' },
  runway: { name: 'Runway', key: 'RUNWAYML_API_SECRET', url: 'https://dev.runwayml.com' },
  xai: { name: 'xAI', key: 'XAI_API_KEY', url: 'https://console.x.ai' },
} as const;

export type Provider = keyof typeof providers;
export const providerIds = Object.keys(providers) as Provider[];
export const ratios = ['1:1', '3:4', '4:3', '9:16', '16:9', '2:3', '3:2'] as const;
export type Ratio = (typeof ratios)[number];
export type OutputKind = 'image' | 'video';

export interface Model {
  id: string;
  label: string;
  kind: OutputKind;
  providers: readonly Provider[];
  ratios: readonly Ratio[];
  resolutions: readonly string[];
  durations: readonly number[];
  maxReferences: number;
  promptLimit: number;
}

const photo: Ratio[] = ['1:1', '3:4', '4:3', '9:16', '16:9'];
const wide: Ratio[] = ['16:9', '9:16'];
const cinema: Ratio[] = [...wide, '1:1', '4:3', '3:4'];
const imageTiers = ['1K', '2K', '4K'];
const videoTiers = ['720p', '1080p'];

function image(
  id: string,
  label: string,
  via: Provider[],
  resolutions = imageTiers,
  aspectRatios = photo,
  maxReferences = 4,
  promptLimit = 4000,
): Model {
  return {
    id,
    label,
    kind: 'image',
    providers: via,
    ratios: aspectRatios,
    resolutions,
    durations: [],
    maxReferences,
    promptLimit,
  };
}

function video(
  id: string,
  label: string,
  via: Provider[],
  durations: number[],
  resolutions = videoTiers,
  aspectRatios = cinema,
  promptLimit = 1500,
): Model {
  return {
    id,
    label,
    kind: 'video',
    providers: via,
    ratios: aspectRatios,
    resolutions,
    durations,
    maxReferences: 1,
    promptLimit,
  };
}

// An offer is the intersection of model capabilities and a provider's request schema.
export const models: readonly Model[] = [
  image('nano-banana-3', 'Nano Banana 3', ['wavespeed', 'fal', 'kie', 'replicate', 'poyo', 'google']),
  image(
    'gpt-image-2.6-flare',
    'GPT Image 2.6 Flare',
    ['wavespeed', 'fal', 'kie', 'poyo', 'openai'],
    ['1K', '2K'],
  ),
  image(
    'gpt-image-2.6-sunburst',
    'GPT Image 2.6 Sunburst',
    ['wavespeed', 'fal', 'kie', 'poyo', 'openai'],
    ['1K', '2K'],
  ),
  image(
    'gpt-image-2.6-economy',
    'GPT Image 2.6 Economy',
    ['kie'],
    ['1K'],
    ['1:1', '4:3', '9:16', '16:9', '2:3', '3:2'],
  ),
  image('flux-3.1-image', 'FLUX 3.1 Image', ['wavespeed', 'replicate', 'poyo', 'bfl']),
  image('seedream-5.5', 'Seedream 5.5', ['wavespeed', 'fal', 'kie', 'poyo'], ['1K', '2K']),
  image('qwen-image-3.0', 'Qwen Image 3', ['wavespeed', 'kie', 'poyo'], ['1K', '2K'], photo, 3, 800),
  image('qwen-image-3.0-pro', 'Qwen Image 3 Pro', ['wavespeed', 'kie', 'poyo'], ['1K', '2K'], photo, 3, 800),
  image('ideogram-4-6', 'Ideogram 4.6', ['wavespeed', 'fal', 'poyo', 'ideogram'], imageTiers, photo, 1),
  image('ideogram-4-6-dev', 'Ideogram 4.6 Dev', ['kie'], imageTiers, photo, 1),
  image('h3-image', 'MiniMax H3 Image', ['wavespeed']),
  image('nano-banana-2.1', 'Nano Banana 2.1', ['google', 'kie', 'poyo']),
  image('nano-banana-2', 'Nano Banana 2', ['wavespeed', 'fal', 'kie', 'replicate', 'poyo', 'google']),
  image('nano-banana-pro', 'Nano Banana Pro', ['wavespeed', 'fal', 'kie', 'replicate', 'poyo', 'google']),
  image(
    'gpt-image-2.5-flare',
    'GPT Image 2.5 Flare',
    ['openai', 'kie', 'poyo'],
    ['1K'],
    ['1:1', '2:3', '3:2'],
  ),
  image(
    'gpt-image-2.5-sunburst',
    'GPT Image 2.5 Sunburst',
    ['openai', 'kie', 'poyo'],
    ['1K'],
    ['1:1', '2:3', '3:2'],
  ),
  image('gen4_image', 'Gen-4 Image', ['runway'], ['1K'], photo, 3, 1000),
  image('grok-imagine-image-2.0', 'Grok Imagine Image 2.0', ['xai'], ['1K', '2K'], photo, 1),
  video(
    'seedance-2.6',
    'Seedance 2.6',
    ['wavespeed', 'fal', 'kie', 'replicate', 'poyo'],
    [4, 5, 6, 8, 10, 12, 15, 20, 25, 30],
  ),
  video(
    'seedance-2.6-flash',
    'Seedance 2.6 Flash',
    ['wavespeed', 'kie', 'poyo'],
    [4, 5, 6, 8, 10, 12, 15, 20, 25, 30],
  ),
  video(
    'gemini-omni-1.2-flash',
    'Gemini Omni 1.2 Flash',
    ['wavespeed', 'fal', 'kie', 'poyo', 'google'],
    [3, 4, 5, 6, 8, 10, 12, 15],
    videoTiers,
    wide,
  ),
  video(
    'kling-4.5',
    'Kling 4.5 Preview',
    ['wavespeed', 'fal', 'kie', 'poyo'],
    [3, 5, 6, 8, 10, 12, 15, 20, 30, 45],
    ['1080p', '480p'],
  ),
  video('flux-3.1-video', 'FLUX 3.1 Video', ['wavespeed', 'bfl', 'poyo'], [5, 6, 8, 10, 12, 15, 20]),
  video(
    'wan-3.0',
    'Wan 3.0',
    ['wavespeed', 'fal', 'kie', 'poyo'],
    [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30],
  ),
  video(
    'wan-3.0-prime',
    'Wan 3.0 Prime',
    ['wavespeed', 'fal', 'kie', 'poyo'],
    [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30],
  ),
  video('ltx-2.5', 'LTX 2.5', ['wavespeed'], [5, 6, 8, 10, 12, 14, 16, 18, 20], videoTiers, wide),
  video('ltx-2.5-fast', 'LTX 2.5 Fast', ['kie', 'poyo'], [6, 8, 10, 12, 14, 16, 18, 20], videoTiers, wide),
  video('ltx-2.5-pro', 'LTX 2.5 Pro', ['kie', 'poyo'], [6, 8, 10], videoTiers, wide),
  video('ray-3.2', 'Luma Ray 3.2', ['wavespeed'], [5]),
  video('happyhorse-1.1', 'HappyHorse 1.1', ['wavespeed'], [3, 4, 5, 6, 8, 10, 12, 15]),
  video('veo-3.1', 'Veo 3.1', ['wavespeed', 'fal', 'replicate'], [4, 6, 8], videoTiers, wide),
  video('veo-3.1-fast', 'Veo 3.1 Fast', ['wavespeed', 'fal', 'replicate'], [4, 6, 8], videoTiers, wide),
  video('h3', 'MiniMax H3', ['wavespeed'], [4, 5, 6, 8, 10, 12, 15], ['768p', '2k']),
  video('h3-max', 'MiniMax H3 Max', ['fal'], [3, 4, 5, 6, 8, 10, 12, 15], ['768p', '480p', '1080p']),
  video(
    'seedance-2.5',
    'Seedance 2.5',
    ['wavespeed', 'fal', 'kie', 'replicate', 'poyo'],
    [4, 5, 6, 8, 10, 12, 15, 20, 25, 30],
  ),
  video('seedance-2', 'Seedance 2.0', ['wavespeed', 'kie'], [4, 5, 6, 8, 10, 12, 15]),
  video(
    'seedance-2-fast',
    'Seedance 2.0 Fast',
    ['wavespeed', 'kie'],
    [4, 5, 6, 8, 10, 12, 15],
    ['720p', '480p'],
  ),
  video('kling-3', 'Kling 3.0', ['fal', 'kie'], [6, 7, 8], videoTiers, ['16:9', '9:16', '1:1']),
  video('gen4.5', 'Gen-4.5', ['runway'], [2, 3, 4, 5, 6, 8, 10], ['720p'], wide, 1000),
  video(
    'grok-imagine-video-1.5',
    'Grok Imagine Video 1.5',
    ['wavespeed', 'kie', 'poyo', 'xai'],
    [3, 4, 5, 6, 8, 10, 12, 15],
    videoTiers,
    ['16:9', '9:16', '1:1'],
  ),
];

export function offersFor(provider: Provider, kind: OutputKind): Model[] {
  return models
    .filter((model) => model.kind === kind && model.providers.includes(provider))
    .map((model) => {
      if (provider === 'ideogram') return { ...model, maxReferences: 4 };
      if (provider === 'replicate' && model.id.startsWith('seedance-'))
        return { ...model, resolutions: ['720p'] };
      if (provider === 'openai')
        return { ...model, ratios: ['1:1', '2:3', '3:2'] as Ratio[], resolutions: ['1K'] };
      return model;
    });
}

export function durationsFor(model: Model, resolution: string) {
  return model.id.startsWith('veo-') && resolution === '1080p' ? [8] : model.durations;
}

export function supportsKind(provider: Provider, kind: OutputKind) {
  return models.some((model) => model.kind === kind && model.providers.includes(provider));
}

export function modelLabel(id: string) {
  return models.find((model) => model.id === id)?.label ?? id;
}

// A first frame controls geometry on some endpoints. Don't offer a ratio the
// provider will ignore or reject.
export function automaticRatio(provider: Provider, model: string) {
  switch (provider) {
    case 'xai':
      return true;
    case 'wavespeed':
      return [
        'seedance-2.5',
        'seedance-2.6',
        'seedance-2.6-flash',
        'kling-4.5',
        'flux-3.1-video',
        'grok-imagine-video-1.5',
        'ltx-2.5',
        'happyhorse-1.1',
        'h3',
      ].includes(model);
    case 'fal':
      return model.startsWith('seedance-') || model.startsWith('kling-') || model === 'h3-max';
    case 'kie':
    case 'poyo':
      return (
        model.startsWith('seedance-') ||
        model.startsWith('ltx-') ||
        model.startsWith('kling-') ||
        model === 'grok-imagine-video-1.5' ||
        model === 'flux-3.1-video'
      );
    case 'bfl':
      return model === 'flux-3.1-video';
    default:
      return false;
  }
}
