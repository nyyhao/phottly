'use client';
import { useIsModelVisible } from '@/modes/_kit/mode-visibility';
import { Cpu, Gauge, Video as VideoIcon } from '@/components/mosh/icons';
import { getVideoPlatformCreditCost } from '@/lib/pricing/platform-economics';
import type { VideoQuality } from '@/server/contexts/generation/domain/models/render-spec';
import {
  RiotChoiceList,
  RiotFrameBlock,
  RiotSection,
  RiotSegmented,
  RiotStepper,
  useSettingsLayout,
} from '@/components/riot-studio/settings/RiotSettingsParts';
import { getBrowserMediaUrl } from './studio.utils';
import {
  VIDEO_STUDIO_MODEL_OPTIONS,
  fitVideoSettings,
  videoStudioModelOption,
  type VideoStudioModel,
} from './video-models';
export function SettingsVideo(props: {
  startingFrameUrl: string | null;
  onClearStartingFrame: () => void;
  model: VideoStudioModel;
  onModelChange: (value: { videoModel: VideoStudioModel; videoMode: VideoQuality; videoDuration: number }) => void;
  mode: VideoQuality;
  onModeChange: (value: VideoQuality) => void;
  duration: number;
  onDurationChange: (value: number) => void;
}) {
  const browserStartingFrame = props.startingFrameUrl ? getBrowserMediaUrl(props.startingFrameUrl) : null;
  const layout = useSettingsLayout();
  const chips = layout === 'chips';
  const activeModel = videoStudioModelOption(props.model);
  const modeOptions = activeModel.qualities;
  const durationOptions = activeModel.durations.map((seconds) => ({
    value: String(seconds),
    label: `${seconds}s`,
  }));
  const visible = useIsModelVisible();
  const modelOptions = VIDEO_STUDIO_MODEL_OPTIONS.filter((option) => visible('video', option.value)).map(
    (option) => {
      const fitted = fitVideoSettings(option.value, props.mode, props.duration);
      const credits = getVideoPlatformCreditCost(option.value, fitted.videoMode, fitted.videoDuration);
      return { value: option.value, label: option.label, sub: `${credits.toLocaleString()} cr` };
    },
  );
  const changeModel = (value: VideoStudioModel) =>
    props.onModelChange({ videoModel: value, ...fitVideoSettings(value, props.mode, props.duration) });
  const model = (
    <RiotChoiceList ariaLabel="Model" options={modelOptions} value={props.model} onChange={changeModel} />
  );
  const startingFrame = (
    <RiotSection
      title="Starting frame"
      summary={browserStartingFrame ? 'Frame picked' : 'No frame yet'}
      thumb={browserStartingFrame}
      icon={<VideoIcon className="h-3.5 w-3.5" />}
      tone={browserStartingFrame ? 'set' : 'empty'}
      size="narrow"
    >
      <RiotFrameBlock
        url={browserStartingFrame}
        alt="Starting frame"
        onClear={props.onClearStartingFrame}
        clearLabel="Clear starting frame"
        emptyTitle="No frame yet"
        emptyCopy="Pick “Make video” on any photo in the thread."
        emptyIcon={<VideoIcon className="h-5 w-5" />}
      />
    </RiotSection>
  );
  if (chips) {
    return (
      <>
        {startingFrame}
        <RiotSection
          title="Model"
          summary={activeModel.label}
          icon={<Cpu className="h-3.5 w-3.5" />}
          size="narrow"
        >
          {model}
        </RiotSection>
        <RiotSection
          title="Quality"
          summary={modeOptions.find((option) => option.value === props.mode)?.label ?? 'Quality'}
          icon={<Gauge className="h-3.5 w-3.5" />}
          size="narrow"
        >
          <RiotChoiceList
            ariaLabel="Quality"
            options={modeOptions}
            value={props.mode}
            onChange={props.onModeChange}
          />
        </RiotSection>
        <RiotStepper
          ariaLabel="Duration"
          options={durationOptions}
          value={String(props.duration)}
          onChange={(value) => props.onDurationChange(Number(value))}
          format={(label) => label}
        />
      </>
    );
  }
  return (
    <>
      {startingFrame}

      <RiotSection title="Output">
        <div className="flex flex-col gap-4">
          <RiotSegmented label="Model" options={modelOptions} value={props.model} onChange={changeModel} dense />
          <RiotSegmented
            label="Quality"
            options={modeOptions}
            value={props.mode}
            onChange={props.onModeChange}
            dense
          />
          <RiotStepper
            ariaLabel="Duration"
            options={durationOptions}
            value={String(props.duration)}
            onChange={(value) => props.onDurationChange(Number(value))}
            format={(label) => label}
          />
        </div>
      </RiotSection>
    </>
  );
}
