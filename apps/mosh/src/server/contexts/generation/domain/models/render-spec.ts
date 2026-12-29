export const IMAGE_RESOLUTIONS = ['1K', '2K', '4K'] as const;
export type ImageResolution = (typeof IMAGE_RESOLUTIONS)[number];
export const VIDEO_QUALITIES = ['std', 'pro', '4K', '480p', '720p', '1080p'] as const;
export type VideoQuality = (typeof VIDEO_QUALITIES)[number];
export type RenderSpec =
  | {
      readonly kind: 'image';
      readonly resolution: ImageResolution;
    }
  | {
      readonly kind: 'video';
      readonly quality: VideoQuality;
      readonly durationSeconds: number;
    };
