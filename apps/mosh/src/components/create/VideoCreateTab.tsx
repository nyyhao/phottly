'use client';
import { useIsModelVisible } from '@/modes/_kit/mode-visibility';
import { useMemo, useState } from 'react';
import { NumberStepper } from '@/components/mosh/number-stepper';
import { Segmented } from '@/components/mosh/segmented';
import {
  CREATION_VIDEO_MODELS,
  getCreationCreditCost,
  getCreationVideoModel,
  type CreationCostRequest,
} from './models';
import { ModeGallery } from '@/modes/_kit/ModeGallery';
import { ModeScreenBody } from '@/modes/_kit/ModeScreen';
import { useModeGallery } from '@/modes/_kit/use-mode-gallery';
import { useModeRun } from '@/modes/_kit/use-mode-run';
import { useCanUsePaidModes } from '@/components/riot-studio/StudioNavLink';
import { CreateComposerShell } from './CreateComposerShell';
import { OptionMenu } from './OptionMenu';
const MODEL_OPTIONS = CREATION_VIDEO_MODELS.map((entry) => ({
  value: entry.id,
  label: entry.label,
  description:
    entry.id === 'kling-3-0-video'
      ? 'Std / Pro / 4K · 6-8s'
      : `Up to ${entry.durations.at(-1)}s, priced by resolution`,
}));
import { RefImagePicker, type UploadedRef } from './RefImagePicker';
const MAX_SEGMENTED_RATIOS = 5;
const KLING_QUALITY_OPTIONS = [
  { value: 'std', label: 'Std' },
  { value: 'pro', label: 'Pro' },
  { value: '4K', label: '4K' },
] as const;
export function VideoCreateTab() {
  const visible = useIsModelVisible();
  const modelOptions = MODEL_OPTIONS.filter((option) => visible('create_video', option.value));
  const [modelId, setModelId] = useState(modelOptions[0]?.value ?? CREATION_VIDEO_MODELS[0].id);
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [klingMode, setKlingMode] = useState<'std' | 'pro' | '4K'>('std');
  const [resolution, setResolution] = useState('720p');
  const [durationSeconds, setDurationSeconds] = useState(6);
  const [startFrame, setStartFrame] = useState<UploadedRef[]>([]);
  const [scrollRoot, setScrollRoot] = useState<HTMLElement | null>(null);
  const canUsePaidModes = useCanUsePaidModes();
  const gallery = useModeGallery('create_video', { surface: 'create' });
  const run = useModeRun({
    setFrames: gallery.setFrames,
    refresh: gallery.refresh,
    failureMessage: 'Could not start the video.',
    mediaType: 'video',
    resume: { surface: 'create', mode: 'create_video' },
  });
  const model = getCreationVideoModel(modelId) ?? CREATION_VIDEO_MODELS[0];
  const isKling = model.id === 'kling-3-0-video';
  const effectiveRatio = model.aspectRatios.includes(aspectRatio) ? aspectRatio : model.aspectRatios[0];
  const effectiveDuration = model.durations.includes(durationSeconds) ? durationSeconds : model.durations[0];
  const effectiveResolution = (model.resolutions as string[] | undefined)?.includes(resolution)
    ? resolution
    : (model.resolutions?.[0] ?? '720p');
  const ratioOptions = model.aspectRatios.map((ratio) => ({ value: ratio, label: ratio }));
  const durationMin = model.durations[0];
  const durationMax = model.durations[model.durations.length - 1];
  const cost = useMemo(() => {
    const request: CreationCostRequest =
      model.id === 'kling-3-0-video'
        ? {
            type: 'video',
            model: 'kling-3-0-video',
            mode: klingMode,
            durationSeconds: effectiveDuration as 6 | 7 | 8,
          }
        : {
            type: 'video',
            model: model.id,
            resolution: effectiveResolution as '480p' | '720p' | '1080p',
            durationSeconds: effectiveDuration,
          };
    return getCreationCreditCost(request);
  }, [klingMode, model.id, effectiveDuration, effectiveResolution]);
  const handleGenerate = () =>
    void run.start({
      v1: {
        mode: 'create_video',
        surface: 'create',
        model: model.id,
        input: {
          prompt: prompt.trim(),
          aspectRatio: effectiveRatio,
          quality: isKling ? klingMode : effectiveResolution,
          durationSeconds: effectiveDuration,
          ...(startFrame[0]?.assetId ? { startFrameAssetId: startFrame[0].assetId } : {}),
        },
      },
      creditCost: cost,
      frameCount: 1,
    });
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <ModeScreenBody className="pt-4" scrollRef={setScrollRoot}>
        <ModeGallery
          frames={gallery.frames}
          status={gallery.status}
          hasMore={gallery.hasMore}
          loadingMore={gallery.loadingMore}
          moreFailed={gallery.moreFailed}
          onLoadMore={gallery.loadMore}
          onRetry={gallery.refresh}
          onDelete={(id) => void gallery.removeFrame(id)}
          scrollRoot={scrollRoot}
          emptyDoodle="arrow-down"
          emptyTitle="Describe a clip below — optionally start from a frame."
        />
      </ModeScreenBody>

      <CreateComposerShell
        prompt={prompt}
        onPromptChange={setPrompt}
        placeholder="Describe the video you want"
        controls={
          <>
            <OptionMenu
              label="Model"
              value={model.id}
              options={modelOptions}
              onChange={(value) => setModelId(value)}
              className="order-1 min-w-[150px] flex-1 sm:order-2 sm:w-[190px] sm:flex-none"
              menuWidth={280}
            />
            {isKling ? (
              <Segmented
                aria-label="Quality"
                options={KLING_QUALITY_OPTIONS}
                value={klingMode}
                onValueChange={setKlingMode}
                size="lg"
                fit="content"
                className="order-2 max-sm:w-full max-sm:[&>*]:flex-1"
              />
            ) : (
              <Segmented
                aria-label="Resolution"
                options={(model.resolutions ?? []).map((entry) => ({ value: entry, label: entry }))}
                value={effectiveResolution}
                onValueChange={setResolution}
                size="lg"
                className="order-2 min-w-[140px] flex-1 sm:max-w-[200px]"
              />
            )}
            <NumberStepper
              aria-label="Length in seconds"
              value={effectiveDuration}
              onValueChange={setDurationSeconds}
              min={durationMin}
              max={durationMax}
              step={1}
              format={(n) => `${n}s`}
              size="lg"
              className="order-2 max-sm:[&>button]:size-9 max-sm:[&>span]:min-w-9"
            />
            {ratioOptions.length <= MAX_SEGMENTED_RATIOS ? (
              <Segmented
                aria-label="Aspect ratio"
                options={ratioOptions}
                value={effectiveRatio}
                onValueChange={setAspectRatio}
                size="lg"
                className="order-2 min-w-[182px] flex-1 sm:max-w-[244px]"
              />
            ) : (
              <OptionMenu
                label="Aspect"
                value={effectiveRatio}
                options={ratioOptions}
                onChange={setAspectRatio}
                className="order-2 w-[140px]"
                menuWidth={180}
              />
            )}
            <div className="order-1 sm:order-2">
              <RefImagePicker
                refs={startFrame}
                onChange={(next) => setStartFrame(next.slice(-1))}
                maxImages={1}
                compact
                label="Frame"
              />
            </div>
          </>
        }
        costCredits={cost}
        canGenerate={canUsePaidModes && prompt.trim().length > 0 && !run.submitting}
        generating={run.submitting}
        error={canUsePaidModes ? null : 'Video needs a plan.'}
        onGenerate={handleGenerate}
      />
    </div>
  );
}
