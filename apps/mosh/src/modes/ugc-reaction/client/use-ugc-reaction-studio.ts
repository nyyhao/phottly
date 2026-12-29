'use client';
import { useIsModelVisible } from '@/modes/_kit/mode-visibility';
import { MULTI_REFERENCE_MODELS } from '@/modes/_kit/ModeControls';
import { useCallback, useMemo, useState } from 'react';
import { useAppUser } from '@/providers/AppUserContext';
import { UGC_REACTION_COUNT_OPTIONS, type UgcReactionEmotionId } from '../ugc-reactions';
import { toast } from '@/components/mosh/toast';
import type { CustomRenderModel } from '@/components/studio/studio-conversation-tab.types';
import { modeCreditCost } from '@/modes/_kit/credit-cost';
import { useModeGallery } from '@/modes/_kit/use-mode-gallery';
import { useModeRun } from '@/modes/_kit/use-mode-run';
import { usePersonReference } from '@/modes/_kit/use-person-reference';
import { definition } from '../definition';
const DEFAULT_FRAME_COUNT: number = UGC_REACTION_COUNT_OPTIONS[1];
export function useUgcReactionStudio() {
  const { credits } = useAppUser();
  const gallery = useModeGallery('ugc_reaction', { surface: 'ugc' });
  const { setFrames, refresh } = gallery;
  const { reference, setReference, uploading, upload } = usePersonReference('/app/ugc');
  const [emotions, setEmotions] = useState<UgcReactionEmotionId[]>([]);
  const [context, setContext] = useState('');
  const [frameCount, setFrameCountState] = useState(DEFAULT_FRAME_COUNT);
  const visible = useIsModelVisible();
  const modelOptions = MULTI_REFERENCE_MODELS.filter((option) => visible('ugc_reaction', option.value));
  const [renderModel, setRenderModel] = useState<CustomRenderModel>(
    () =>
      modelOptions.find((option) => option.value === 'nano-banana-2')?.value ??
      modelOptions[0]?.value ??
      'nano-banana-2',
  );
  const setFrameCount = useCallback((next: number) => {
    setFrameCountState(next);
    setEmotions((prev) => (prev.length > next ? prev.slice(0, next) : prev));
  }, []);
  const updateEmotions = useCallback(
    (next: UgcReactionEmotionId[]) => setEmotions(next.slice(0, frameCount)),
    [frameCount],
  );
  const creditCost = useMemo(
    () => modeCreditCost(definition, { outputs: frameCount, model: renderModel }),
    [frameCount, renderModel],
  );
  const blockedReason = reference ? null : 'Pick a person first.';
  const run = useModeRun({
    setFrames,
    refresh,
    failureMessage: 'Failed to start the reaction set.',
    mediaType: 'image',
    resume: { surface: 'ugc' },
  });
  const { start } = run;
  const generate = useCallback(async () => {
    if (!reference) {
      toast.error('Pick a person first.');
      return;
    }
    await start({
      v1: {
        mode: 'ugc_reaction',
        surface: 'ugc',
        subjectPersonaId: reference.personaId,
        outputs: frameCount,
        model: renderModel,
        input: {
          emotions,
          ...(context.trim() ? { context: context.trim() } : {}),
          ...(reference.baseRefAssetId ? { baseImageAssetId: reference.baseRefAssetId } : {}),
        },
      },
      creditCost,
      frameCount,
    });
  }, [context, creditCost, emotions, frameCount, reference, renderModel, start]);
  return {
    gallery,
    reference,
    setReference,
    uploading,
    upload,
    emotions,
    setEmotions: updateEmotions,
    context,
    setContext,
    frameCount,
    setFrameCount,
    renderModel,
    setRenderModel,
    modelOptions,
    creditCost,
    credits,
    blockedReason,
    generate,
    submitting: run.submitting,
    generating: run.generating,
  };
}
