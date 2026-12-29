export const IMAGE_MODEL_KEYS = [
  'nano-banana-2',
  'nano-banana-2-lite',
  'nano-banana-pro',
  'gpt-image-2',
  'seedream-5-pro',
  'gpt-image-2-5-flare',
  'gpt-image-2-5-sunburst',
  'nano-banana-3',
  'gpt-image-2-6-flare',
  'gpt-image-2-6-sunburst',
] as const;
export const VIDEO_MODEL_KEYS = [
  'kling-3-0-video',
  'seedance-2',
  'seedance-2-fast',
  'seedance-2-5',
  'seedance-2-6',
  'seedance-2-6-flash',
  'grok-imagine-1-5',
] as const;
export const RETIRED_MODEL_KEYS = ['z-image'] as const;
export const MODEL_KEYS = [...IMAGE_MODEL_KEYS, ...VIDEO_MODEL_KEYS, ...RETIRED_MODEL_KEYS] as const;
export type ImageModelKey = (typeof IMAGE_MODEL_KEYS)[number];
export type VideoModelKey = (typeof VIDEO_MODEL_KEYS)[number];
export type ModelKey = (typeof MODEL_KEYS)[number];
export function isModelKey(value: string): value is ModelKey {
  return (MODEL_KEYS as readonly string[]).includes(value);
}
