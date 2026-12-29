import { VIDEO_STUDIO_MODELS } from '@/modes/video/definition';
import { MODEL_CATALOG, type OfferedDurations } from '@/server/contexts/generation/domain/models/catalog';
import type { VideoQuality } from '@/server/contexts/generation/domain/models/render-spec';
export type VideoStudioModel = (typeof VIDEO_STUDIO_MODELS)[number];
export const DEFAULT_VIDEO_STUDIO_MODEL: VideoStudioModel = 'kling-3-0-video';
const QUALITY_LABELS: Record<VideoQuality, string> = {
  std: 'Standard',
  pro: 'HD',
  '4K': '4K',
  '480p': '480p',
  '720p': '720p',
  '1080p': '1080p',
};
export type VideoStudioModelOption = {
  value: VideoStudioModel;
  label: string;
  qualities: ReadonlyArray<{
    value: VideoQuality;
    label: string;
  }>;
  durations: readonly number[];
};
function offeredSeconds(durations: OfferedDurations): number[] {
  if (durations.kind === 'set') return [...durations.seconds];
  return Array.from(
    { length: durations.maxSeconds - durations.minSeconds + 1 },
    (_, i) => durations.minSeconds + i,
  );
}
export const VIDEO_STUDIO_MODEL_OPTIONS: readonly VideoStudioModelOption[] = VIDEO_STUDIO_MODELS.map((key) => {
  const entry = MODEL_CATALOG[key];
  const offers = Object.entries(entry.videoQualities) as Array<
    [
      VideoQuality,
      {
        durations: OfferedDurations;
      },
    ]
  >;
  return {
    value: key,
    label: entry.label,
    qualities: offers.map(([quality]) => ({ value: quality, label: QUALITY_LABELS[quality] })),
    durations: offeredSeconds(offers[0]![1].durations),
  };
});
export function videoStudioModelOption(model: VideoStudioModel): VideoStudioModelOption {
  return VIDEO_STUDIO_MODEL_OPTIONS.find((option) => option.value === model)!;
}
export function fitVideoSettings(
  model: VideoStudioModel,
  quality: VideoQuality,
  durationSeconds: number,
): {
  videoMode: VideoQuality;
  videoDuration: number;
} {
  const option = videoStudioModelOption(model);
  const videoMode = option.qualities.some((q) => q.value === quality) ? quality : option.qualities[0]!.value;
  const videoDuration = option.durations.reduce((best, seconds) =>
    Math.abs(seconds - durationSeconds) < Math.abs(best - durationSeconds) ? seconds : best,
  );
  return { videoMode, videoDuration };
}
