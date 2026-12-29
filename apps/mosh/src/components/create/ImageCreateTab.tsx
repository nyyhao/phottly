'use client';
import { useIsModelVisible } from '@/modes/_kit/mode-visibility';
import { useMemo, useState } from 'react';
import { Segmented } from '@/components/mosh/segmented';
import { CREATION_IMAGE_MODELS, getCreationCreditCost, getCreationImageModel } from './models';
import { ModeGallery } from '@/modes/_kit/ModeGallery';
import { ModeScreenBody } from '@/modes/_kit/ModeScreen';
import { useModeGallery } from '@/modes/_kit/use-mode-gallery';
import { useModeRun } from '@/modes/_kit/use-mode-run';
import { CreateComposerShell } from './CreateComposerShell';
import { OptionMenu } from './OptionMenu';
const MODEL_OPTIONS = CREATION_IMAGE_MODELS.map((entry) => ({
  value: entry.id,
  label: entry.label,
  description: `${getCreationCreditCost({ type: 'image', model: entry.id })} cr / image${entry.requiresRefImage ? ' · needs a reference' : ''}`,
}));
import { RefImagePicker, type UploadedRef } from './RefImagePicker';
const MAX_SEGMENTED_RATIOS = 5;
export function ImageCreateTab() {
  const visible = useIsModelVisible();
  const modelOptions = MODEL_OPTIONS.filter((option) => visible('create_image', option.value));
  const [modelId, setModelId] = useState(modelOptions[0]?.value ?? CREATION_IMAGE_MODELS[0].id);
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [refs, setRefs] = useState<UploadedRef[]>([]);
  const [scrollRoot, setScrollRoot] = useState<HTMLElement | null>(null);
  const gallery = useModeGallery('create_image');
  const run = useModeRun({
    setFrames: gallery.setFrames,
    refresh: gallery.refresh,
    failureMessage: 'Could not start the image.',
    mediaType: 'image',
    resume: { surface: 'create', mode: 'create_image' },
  });
  const model = getCreationImageModel(modelId) ?? CREATION_IMAGE_MODELS[0];
  const cost = useMemo(() => getCreationCreditCost({ type: 'image', model: model.id }), [model.id]);
  const effectiveRatio = model.aspectRatios.includes(aspectRatio) ? aspectRatio : model.aspectRatios[0];
  const canGenerate = prompt.trim().length > 0 && !run.submitting && (!model.requiresRefImage || refs.length > 0);
  const ratioOptions = model.aspectRatios.map((ratio) => ({ value: ratio, label: ratio }));
  const handleGenerate = () =>
    void run.start({
      v1: {
        mode: 'create_image',
        surface: 'create',
        model: model.id,
        input: {
          prompt: prompt.trim(),
          aspectRatio: effectiveRatio,
          referenceAssetIds: refs.map((ref) => ref.assetId),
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
          emptyTitle="Describe an image below — results land here."
        />
      </ModeScreenBody>

      <CreateComposerShell
        prompt={prompt}
        onPromptChange={setPrompt}
        placeholder="Describe the image you want"
        controls={
          <>
            <OptionMenu
              label="Model"
              value={model.id}
              options={modelOptions}
              onChange={(value) => setModelId(value)}
              className="order-1 min-w-[128px] flex-1 sm:order-2 sm:w-[190px] sm:flex-none"
              menuWidth={280}
            />
            {ratioOptions.length <= MAX_SEGMENTED_RATIOS ? (
              <Segmented
                aria-label="Aspect ratio"
                options={ratioOptions}
                value={effectiveRatio}
                onValueChange={setAspectRatio}
                size="lg"
                className="order-2 min-w-[250px] flex-1 sm:max-w-[288px]"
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
                refs={refs}
                onChange={setRefs}
                maxImages={model.maxRefImages}
                compact
                label={model.requiresRefImage ? 'Refs · required' : 'Refs'}
              />
            </div>
          </>
        }
        costCredits={cost}
        canGenerate={canGenerate}
        generating={run.submitting}
        onGenerate={handleGenerate}
      />
    </div>
  );
}
