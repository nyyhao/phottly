import type { PlanTier } from '@/config/subscription-plans';
import type { PersonaPhotoshootGenerationMode } from '@/config/photoshoot-modes';
import { photoshootModeDefinition } from '@/config/photoshoot-modes';
import { pricingPolicy } from '@/server/contexts/billing/domain/models/pricing';
import type { ImageModelKey, VideoModelKey } from '@/server/contexts/generation/domain/models/model-keys';
import { PLANNING_PROVIDER_USD_COST, priceRun } from '@/server/contexts/generation/domain/models/pricing';
import type {
  ImageResolution,
  RenderSpec,
  VideoQuality,
} from '@/server/contexts/generation/domain/models/render-spec';
export type ImageRenderModel = ImageModelKey;
type ImageRenderResolution = ImageResolution;
const DEFAULT_IMAGE_RENDER_MODEL: ImageRenderModel = 'nano-banana-2';
const MARKETING_PHOTO_FRAME_COUNT = 3;
const MARKETING_PHOTO_RESOLUTION: ImageRenderResolution = '1K';
const MARKETING_VIDEO_MODE = 'std' as const;
const MARKETING_VIDEO_DURATION_SECONDS = 6 as const;
function outputCredits(model: Parameters<typeof priceRun>[0]['model'], renderSpec: RenderSpec): number {
  return priceRun({ model, renderSpec, outputs: 1, hasPlanningFee: false, policy: pricingPolicy() })
    .perOutputCredits;
}
function platformCreditsForProviderUsdCost(providerUsd: number): number {
  const { netUsdPerCredit, targetGrossMargin } = pricingPolicy();
  if (providerUsd <= 0 || netUsdPerCredit <= 0) return 0;
  const rawCredits = providerUsd / (1 - targetGrossMargin) / netUsdPerCredit;
  return Math.ceil(rawCredits / 5) * 5;
}
export function getImagePlatformCreditCost(
  resolution: ImageRenderResolution,
  model: ImageRenderModel = DEFAULT_IMAGE_RENDER_MODEL,
): number {
  return outputCredits(model, { kind: 'image', resolution });
}
export const getNanoBanana2PlatformCreditCost = getImagePlatformCreditCost;
export function getKling3PlatformCreditCost(mode: 'std' | 'pro' | '4K', durationSeconds: 6 | 7 | 8): number {
  return outputCredits('kling-3-0-video', { kind: 'video', quality: mode, durationSeconds });
}
export function getVideoPlatformCreditCost(
  model: VideoModelKey,
  quality: VideoQuality,
  durationSeconds: number,
): number {
  return outputCredits(model, { kind: 'video', quality, durationSeconds });
}
export type Seedance2Variant = Extract<VideoModelKey, `seedance-${string}`>;
export type Seedance2Resolution = '480p' | '720p' | '1080p';

export function getSeedance2PlatformCreditCost(
  variant: Seedance2Variant,
  resolution: Seedance2Resolution,
  durationSeconds: number,
): number {
  return outputCredits(variant, { kind: 'video', quality: resolution, durationSeconds });
}
export function getPersonaPhotoshootPlatformCreditCost(params: {
  resolution: ImageRenderResolution;
  frameCount: number;
  generationMode: PersonaPhotoshootGenerationMode;
  model?: ImageRenderModel;
}): number {
  const perFrameCredits = getImagePlatformCreditCost(params.resolution, params.model);
  const planningUsd = photoshootModeDefinition(params.generationMode)?.pricing.planningFee
    ? PLANNING_PROVIDER_USD_COST
    : 0;
  return perFrameCredits * params.frameCount + platformCreditsForProviderUsdCost(planningUsd);
}
export function getMarketingPhotoGenerationCreditCost(): number {
  return getPersonaPhotoshootPlatformCreditCost({
    resolution: MARKETING_PHOTO_RESOLUTION,
    frameCount: MARKETING_PHOTO_FRAME_COUNT,
    generationMode: 'custom',
  });
}
function getMarketingVideoCreditCost(): number {
  return getKling3PlatformCreditCost(MARKETING_VIDEO_MODE, MARKETING_VIDEO_DURATION_SECONDS);
}
type PlanMonthlyUsageLimits = {
  photoCount: number;
  videoCount: number;
};
export function getPlanMonthlyUsageLimits(creditsPerMonth: number): PlanMonthlyUsageLimits {
  const photoJobCost = getMarketingPhotoGenerationCreditCost();
  const videoCost = getMarketingVideoCreditCost();
  return {
    photoCount: Math.max(1, Math.floor(creditsPerMonth / photoJobCost) * MARKETING_PHOTO_FRAME_COUNT),
    videoCount: Math.max(1, Math.floor(creditsPerMonth / videoCost)),
  };
}
function formatUsageLimitsFeature(limits: PlanMonthlyUsageLimits): string {
  return `Up to ${limits.photoCount.toLocaleString()} photos or ${limits.videoCount.toLocaleString()} videos`;
}
export function buildSubscriptionPlanFeatures(tier: PlanTier, creditsPerMonth: number): string[] {
  const limits = getPlanMonthlyUsageLimits(creditsPerMonth);
  const usageLine = formatUsageLimitsFeature(limits);
  if (tier === 'studio') {
    return [
      `${creditsPerMonth.toLocaleString()} tokens a month`,
      usageLine,
      'Upload your own photo',
      'Standard, HD & 4K video',
      'UltraReal mode',
      'Remix mode',
    ];
  }
  if (tier === 'atelier') {
    return [
      `${creditsPerMonth.toLocaleString()} tokens a month`,
      usageLine,
      'All Studio features',
      'Daily bonus credits',
    ];
  }
  return [
    `${creditsPerMonth.toLocaleString()} tokens a month`,
    usageLine,
    'All Atelier features',
    'Priority queue',
    'Priority support',
  ];
}
