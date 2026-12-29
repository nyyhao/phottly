import { AppError } from '@/server/kernel/domain/errors';
import type { ModelKey } from './model-keys';
import type { ImageResolution, RenderSpec, VideoQuality } from './render-spec';
export type ModelKind = 'image' | 'video';
export type ProviderConcurrencyGroup = 'image' | 'kling_video' | 'seedance_video' | 'grok_video';
export type OfferedDurations =
  | {
      readonly kind: 'set';
      readonly seconds: readonly number[];
    }
  | {
      readonly kind: 'range';
      readonly minSeconds: number;
      readonly maxSeconds: number;
    };
export type VideoQualityOffer = {
  readonly usdPerSecond: number;
  readonly durations: OfferedDurations;
};
export type ImageModelCatalogEntry = {
  readonly key: ModelKey;
  readonly kind: 'image';
  readonly label: string;
  readonly lifecycle: 'active';
  readonly providerGroup: ProviderConcurrencyGroup;
  readonly maxReferenceImages: number;
  readonly aspectRatios: readonly string[];
  readonly imageCostsUsd: Partial<Record<ImageResolution, number>>;
};
export type VideoModelCatalogEntry = {
  readonly key: ModelKey;
  readonly kind: 'video';
  readonly label: string;
  readonly lifecycle: 'active';
  readonly providerGroup: ProviderConcurrencyGroup;
  readonly maxReferenceImages: number;
  readonly aspectRatios: readonly string[];
  readonly videoQualities: Partial<Record<VideoQuality, VideoQualityOffer>>;
};
export type RetiredModelCatalogEntry = {
  readonly key: ModelKey;
  readonly kind: ModelKind;
  readonly label: string;
  readonly lifecycle: 'retired';
};
export type ModelCatalogEntry = ImageModelCatalogEntry | VideoModelCatalogEntry | RetiredModelCatalogEntry;
const WIDE_ASPECT_RATIOS = ['1:1', '3:4', '4:3', '9:16', '16:9'] as const;
const EXTENDED_IMAGE_RATIOS = ['1:1', '2:3', '3:2', '4:3', '3:4', '4:5', '5:4', '16:9', '9:16', '21:9'] as const;
const NANO_BANANA_2_LITE_ASPECT_RATIOS = [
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
] as const;
const KLING_DURATIONS: OfferedDurations = { kind: 'set', seconds: [6, 7, 8] };
const SEEDANCE_DURATIONS: OfferedDurations = { kind: 'range', minSeconds: 4, maxSeconds: 15 };
const SEEDANCE_LONG_DURATIONS: OfferedDurations = { kind: 'range', minSeconds: 4, maxSeconds: 30 };
const GROK_IMAGINE_DURATIONS: OfferedDurations = { kind: 'range', minSeconds: 1, maxSeconds: 15 };
function imageModel(entry: Omit<ImageModelCatalogEntry, 'kind' | 'lifecycle'>): ImageModelCatalogEntry {
  return { ...entry, kind: 'image', lifecycle: 'active' };
}
function videoModel(entry: Omit<VideoModelCatalogEntry, 'kind' | 'lifecycle'>): VideoModelCatalogEntry {
  return { ...entry, kind: 'video', lifecycle: 'active' };
}
export const MODEL_CATALOG = {
  'nano-banana-2': imageModel({
    key: 'nano-banana-2',
    label: 'Nano Banana 2',
    providerGroup: 'image',
    maxReferenceImages: 14,
    aspectRatios: WIDE_ASPECT_RATIOS,
    imageCostsUsd: { '1K': 0.04, '2K': 0.06, '4K': 0.09 },
  }),
  'nano-banana-2-lite': imageModel({
    key: 'nano-banana-2-lite',
    label: 'Nano Banana 2 Lite',
    providerGroup: 'image',
    maxReferenceImages: 14,
    aspectRatios: NANO_BANANA_2_LITE_ASPECT_RATIOS,
    imageCostsUsd: { '1K': 0.025, '2K': 0.025, '4K': 0.025 },
  }),
  'nano-banana-pro': imageModel({
    key: 'nano-banana-pro',
    label: 'Nano Banana Pro',
    providerGroup: 'image',
    maxReferenceImages: 8,
    aspectRatios: WIDE_ASPECT_RATIOS,
    imageCostsUsd: { '1K': 0.09, '2K': 0.09, '4K': 0.175 },
  }),
  'gpt-image-2': imageModel({
    key: 'gpt-image-2',
    label: 'GPT Image 2',
    providerGroup: 'image',
    maxReferenceImages: 8,
    aspectRatios: ['1:1', '3:2', '2:3'],
    imageCostsUsd: { '1K': 0.03, '2K': 0.05, '4K': 0.08 },
  }),
  'seedream-5-pro': imageModel({
    key: 'seedream-5-pro',
    label: 'Seedream 5 Pro',
    providerGroup: 'image',
    maxReferenceImages: 10,
    aspectRatios: ['9:16'],
    imageCostsUsd: { '1K': 0.09, '2K': 0.09, '4K': 0.175 },
  }),
  'gpt-image-2-5-flare': imageModel({
    key: 'gpt-image-2-5-flare',
    label: 'GPT Image 2.5 Flare',
    providerGroup: 'image',
    maxReferenceImages: 16,
    aspectRatios: EXTENDED_IMAGE_RATIOS,
    imageCostsUsd: { '1K': 0.0066, '2K': 0.013, '4K': 0.013 },
  }),
  'gpt-image-2-5-sunburst': imageModel({
    key: 'gpt-image-2-5-sunburst',
    label: 'GPT Image 2.5 Sunburst',
    providerGroup: 'image',
    maxReferenceImages: 16,
    aspectRatios: EXTENDED_IMAGE_RATIOS,
    imageCostsUsd: { '1K': 0.0066, '2K': 0.013, '4K': 0.013 },
  }),
  'nano-banana-3': imageModel({
    key: 'nano-banana-3',
    label: 'Nano Banana 3',
    providerGroup: 'image',
    maxReferenceImages: 14,
    aspectRatios: EXTENDED_IMAGE_RATIOS,
    imageCostsUsd: { '1K': 0.068, '2K': 0.088, '4K': 0.148 },
  }),
  'gpt-image-2-6-flare': imageModel({
    key: 'gpt-image-2-6-flare',
    label: 'GPT Image 2.6 Flare',
    providerGroup: 'image',
    maxReferenceImages: 4,
    aspectRatios: EXTENDED_IMAGE_RATIOS,
    imageCostsUsd: { '1K': 0.11, '2K': 0.16, '4K': 0.24 },
  }),
  'gpt-image-2-6-sunburst': imageModel({
    key: 'gpt-image-2-6-sunburst',
    label: 'GPT Image 2.6 Sunburst',
    providerGroup: 'image',
    maxReferenceImages: 4,
    aspectRatios: EXTENDED_IMAGE_RATIOS,
    imageCostsUsd: { '1K': 0.11, '2K': 0.16, '4K': 0.24 },
  }),

  'kling-3-0-video': videoModel({
    key: 'kling-3-0-video',
    label: 'Kling 3.0',
    providerGroup: 'kling_video',
    maxReferenceImages: 1,
    aspectRatios: ['16:9', '9:16', '1:1'],
    videoQualities: {
      std: { usdPerSecond: 0.07, durations: KLING_DURATIONS },
      pro: { usdPerSecond: 0.09, durations: KLING_DURATIONS },
      '4K': { usdPerSecond: 0.335, durations: KLING_DURATIONS },
    },
  }),
  'seedance-2': videoModel({
    key: 'seedance-2',
    label: 'Seedance 2.0',
    providerGroup: 'seedance_video',
    maxReferenceImages: 1,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    videoQualities: {
      '480p': { usdPerSecond: 0.095, durations: SEEDANCE_DURATIONS },
      '720p': { usdPerSecond: 0.205, durations: SEEDANCE_DURATIONS },
      '1080p': { usdPerSecond: 0.51, durations: SEEDANCE_DURATIONS },
    },
  }),
  'seedance-2-fast': videoModel({
    key: 'seedance-2-fast',
    label: 'Seedance 2.0 Fast',
    providerGroup: 'seedance_video',
    maxReferenceImages: 1,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    videoQualities: {
      '480p': { usdPerSecond: 0.0775, durations: SEEDANCE_DURATIONS },
      '720p': { usdPerSecond: 0.165, durations: SEEDANCE_DURATIONS },
    },
  }),
  'seedance-2-5': videoModel({
    key: 'seedance-2-5',
    label: 'Seedance 2.5',
    providerGroup: 'seedance_video',
    maxReferenceImages: 1,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    videoQualities: {
      '480p': { usdPerSecond: 0.14, durations: SEEDANCE_LONG_DURATIONS },
      '720p': { usdPerSecond: 0.315, durations: SEEDANCE_LONG_DURATIONS },
      '1080p': { usdPerSecond: 0.79, durations: SEEDANCE_LONG_DURATIONS },
    },
  }),
  'seedance-2-6': videoModel({
    key: 'seedance-2-6',
    label: 'Seedance 2.6',
    providerGroup: 'seedance_video',
    maxReferenceImages: 1,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    videoQualities: {
      '720p': { usdPerSecond: 0.38, durations: SEEDANCE_LONG_DURATIONS },
      '1080p': { usdPerSecond: 0.95, durations: SEEDANCE_LONG_DURATIONS },
    },
  }),
  'seedance-2-6-flash': videoModel({
    key: 'seedance-2-6-flash',
    label: 'Seedance 2.6 Flash',
    providerGroup: 'seedance_video',
    maxReferenceImages: 1,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    videoQualities: {
      '480p': { usdPerSecond: 0.08, durations: SEEDANCE_LONG_DURATIONS },
      '720p': { usdPerSecond: 0.16, durations: SEEDANCE_LONG_DURATIONS },
      '1080p': { usdPerSecond: 0.32, durations: SEEDANCE_LONG_DURATIONS },
    },
  }),
  'grok-imagine-1-5': videoModel({
    key: 'grok-imagine-1-5',
    label: 'Grok Imagine 1.5',
    providerGroup: 'grok_video',
    maxReferenceImages: 1,
    aspectRatios: ['16:9', '9:16', '1:1', '3:2', '2:3'],
    videoQualities: {
      '480p': { usdPerSecond: 0.0725, durations: GROK_IMAGINE_DURATIONS },
      '720p': { usdPerSecond: 0.125, durations: GROK_IMAGINE_DURATIONS },
      '1080p': { usdPerSecond: 0.225, durations: GROK_IMAGINE_DURATIONS },
    },
  }),
  'z-image': {
    key: 'z-image',
    kind: 'image',
    label: 'Z-Image',
    lifecycle: 'retired',
  },
} satisfies Record<ModelKey, ModelCatalogEntry>;
function renderSpecNotOffered(model: ModelKey, label: string, spec: RenderSpec): AppError {
  return new AppError(
    'invalid',
    'generation.render_spec_not_offered',
    `${label} does not offer this render spec.`,
    {
      details: { model, spec },
    },
  );
}
function durationIsOffered(durations: OfferedDurations, seconds: number): boolean {
  if (durations.kind === 'set') {
    return durations.seconds.includes(seconds);
  }
  return Number.isInteger(seconds) && seconds >= durations.minSeconds && seconds <= durations.maxSeconds;
}
export function providerUsdCostForRenderSpec(model: ModelKey, spec: RenderSpec): number {
  const entry = MODEL_CATALOG[model];
  if (entry.lifecycle === 'retired') {
    throw new AppError(
      'invalid',
      'generation.model_retired',
      `${entry.label} is retired and cannot render new outputs.`,
      {
        details: { model },
      },
    );
  }
  if (entry.kind === 'image') {
    if (spec.kind !== 'image') {
      throw renderSpecNotOffered(model, entry.label, spec);
    }
    const usd = entry.imageCostsUsd[spec.resolution];
    if (usd === undefined) {
      throw renderSpecNotOffered(model, entry.label, spec);
    }
    return usd;
  }
  if (spec.kind !== 'video') {
    throw renderSpecNotOffered(model, entry.label, spec);
  }
  const offer = entry.videoQualities[spec.quality];
  if (!offer || !durationIsOffered(offer.durations, spec.durationSeconds)) {
    throw renderSpecNotOffered(model, entry.label, spec);
  }
  return offer.usdPerSecond * spec.durationSeconds;
}
