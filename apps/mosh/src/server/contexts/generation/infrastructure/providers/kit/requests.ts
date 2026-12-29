import type { ImageResolution } from '../../../domain/models/render-spec';
export function orAuto(aspectRatio: string): string {
  return aspectRatio.trim().length > 0 ? aspectRatio : 'auto';
}
export const NANO_BANANA_2_LITE_SIZES: ReadonlySet<string> = new Set([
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
]);
export function nanoBanana2LiteSize(aspectRatio: string): string {
  return NANO_BANANA_2_LITE_SIZES.has(aspectRatio) ? aspectRatio : '1:1';
}
const GPT_IMAGE_2_ASPECT_RATIOS: ReadonlySet<string> = new Set([
  'auto',
  '1:1',
  '5:4',
  '9:16',
  '21:9',
  '16:9',
  '4:3',
  '3:2',
  '4:5',
  '3:4',
  '2:3',
]);
export function gptImage2AspectRatio(aspectRatio: string): string {
  return GPT_IMAGE_2_ASPECT_RATIOS.has(aspectRatio) ? aspectRatio : 'auto';
}
export function gptImage2Resolution(resolution: ImageResolution, aspectRatio: string): ImageResolution {
  return resolution === '4K' && (aspectRatio === 'auto' || aspectRatio === '1:1') ? '1K' : resolution;
}
const GPT_IMAGE_25_SIZES: ReadonlySet<string> = new Set([
  'auto',
  '1:1',
  '2:3',
  '3:2',
  '4:3',
  '3:4',
  '4:5',
  '5:4',
  '16:9',
  '9:16',
  '21:9',
]);
export function gptImage25Size(aspectRatio: string): string {
  return GPT_IMAGE_25_SIZES.has(aspectRatio) ? aspectRatio : 'auto';
}
export function gptImage25Resolution(resolution: ImageResolution, size: string): ImageResolution {
  if (size === 'auto') return '1K';
  return resolution === '2K' || resolution === '4K' ? resolution : '1K';
}
export const SEEDREAM_5_PRO_SIZE = '9:16';
export const SEEDREAM_5_PRO_OUTPUT_FORMAT = 'jpeg';
