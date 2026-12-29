import {
  getImagePlatformCreditCost,
  getKling3PlatformCreditCost,
  getSeedance2PlatformCreditCost,
  type Seedance2Resolution,
  type Seedance2Variant,
} from '@/lib/pricing/platform-economics';
import {
  MODEL_CATALOG,
  type VideoModelCatalogEntry,
  type VideoQualityOffer,
} from '@/server/contexts/generation/domain/models/catalog';
export type CreationImageModelId =
  | 'nano-banana-2'
  | 'nano-banana-pro'
  | 'gpt-image-2'
  | 'seedream-5-pro'
  | 'gpt-image-2-5-flare'
  | 'gpt-image-2-5-sunburst'
  | 'nano-banana-3'
  | 'gpt-image-2-6-flare'
  | 'gpt-image-2-6-sunburst';
export type CreationVideoModelId = 'kling-3-0-video' | Seedance2Variant;
type CreationImageModel = {
  id: CreationImageModelId;
  label: string;
  aspectRatios: string[];
  maxRefImages: number;
  requiresRefImage: boolean;
};
type CreationVideoModel = {
  id: CreationVideoModelId;
  label: string;
  aspectRatios: string[];
  modes?: Array<'std' | 'pro' | '4K'>;
  durations: number[];
  resolutions?: Seedance2Resolution[];
  supportsStartFrame: true;
};
function catalogImageModel(id: CreationImageModelId, aspectRatios?: string[]): CreationImageModel {
  const entry = MODEL_CATALOG[id];
  return {
    id,
    label: entry.label,
    aspectRatios: aspectRatios ?? [...entry.aspectRatios],
    maxRefImages: entry.maxReferenceImages,
    requiresRefImage: false,
  };
}
function catalogVideoDurations(entry: VideoModelCatalogEntry): number[] {
  const offer = Object.values(entry.videoQualities)[0] as VideoQualityOffer;
  const durations = offer.durations;
  if (durations.kind === 'set') return [...durations.seconds];
  return Array.from(
    { length: durations.maxSeconds - durations.minSeconds + 1 },
    (_, i) => durations.minSeconds + i,
  );
}
export const CREATION_IMAGE_MODELS: CreationImageModel[] = [
  catalogImageModel('nano-banana-2'),
  catalogImageModel('nano-banana-3'),
  catalogImageModel('gpt-image-2-6-flare'),
  catalogImageModel('gpt-image-2-6-sunburst'),

  catalogImageModel('nano-banana-pro'),
  catalogImageModel('gpt-image-2'),
  catalogImageModel('seedream-5-pro', ['9:16']),
  catalogImageModel('gpt-image-2-5-flare'),
  catalogImageModel('gpt-image-2-5-sunburst'),
];
export const CREATION_VIDEO_MODELS: CreationVideoModel[] = [
  {
    id: 'kling-3-0-video',
    label: MODEL_CATALOG['kling-3-0-video'].label,
    aspectRatios: [...MODEL_CATALOG['kling-3-0-video'].aspectRatios],
    modes: Object.keys(MODEL_CATALOG['kling-3-0-video'].videoQualities) as Array<'std' | 'pro' | '4K'>,
    durations: catalogVideoDurations(MODEL_CATALOG['kling-3-0-video']),
    supportsStartFrame: true,
  },
  ...(['seedance-2-6', 'seedance-2-6-flash', 'seedance-2-5', 'seedance-2', 'seedance-2-fast'] as const).map(
    (id) => {
      const entry = MODEL_CATALOG[id];
      return {
        id,
        label: entry.label,
        aspectRatios: [...entry.aspectRatios],
        durations: catalogVideoDurations(entry),
        resolutions: Object.keys(entry.videoQualities) as Seedance2Resolution[],
        supportsStartFrame: true as const,
      };
    },
  ),
];
export function getCreationImageModel(id: string): CreationImageModel | null {
  return CREATION_IMAGE_MODELS.find((model) => model.id === id) ?? null;
}
export function getCreationVideoModel(id: string): CreationVideoModel | null {
  return CREATION_VIDEO_MODELS.find((model) => model.id === id) ?? null;
}
export type CreationCostRequest =
  | {
      type: 'image';
      model: CreationImageModelId;
    }
  | {
      type: 'video';
      model: 'kling-3-0-video';
      mode: 'std' | 'pro' | '4K';
      durationSeconds: 6 | 7 | 8;
    }
  | {
      type: 'video';
      model: Seedance2Variant;
      resolution: Seedance2Resolution;
      durationSeconds: number;
    };
export function getCreationCreditCost(request: CreationCostRequest): number {
  if (request.type === 'image') {
    return getImagePlatformCreditCost('1K', request.model);
  }
  if (request.model === 'kling-3-0-video') {
    return getKling3PlatformCreditCost(request.mode, request.durationSeconds);
  }
  return getSeedance2PlatformCreditCost(request.model, request.resolution, request.durationSeconds);
}
