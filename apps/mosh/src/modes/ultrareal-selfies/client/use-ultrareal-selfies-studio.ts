'use client';
import { useIsModelVisible } from '@/modes/_kit/mode-visibility';
import { MODEL_SLIDER_OPTIONS } from '@/components/studio/PowerSlider';
import { useCallback, useMemo, useState } from 'react';
import { useAppUser } from '@/providers/AppUserContext';
import { toast } from '@/components/mosh/toast';
import type { CustomRenderModel } from '@/components/studio/studio-conversation-tab.types';
import { useCanUsePaidModes } from '@/components/riot-studio/StudioNavLink';
import type { Lighting } from '@/modes/_kit/ModeControls';
import { modeCreditCost } from '@/modes/_kit/credit-cost';
import { useModeGallery } from '@/modes/_kit/use-mode-gallery';
import { useModeRun } from '@/modes/_kit/use-mode-run';
import { usePersonReference } from '@/modes/_kit/use-person-reference';
import { definition } from '../definition';
const MODE = definition.key;
const SURFACE = definition.surfaces.default;
const DEFAULT_FRAME_COUNT = definition.outputs.default;
const DEFAULT_RENDER_MODEL: CustomRenderModel = 'nano-banana-2-lite';
export function useUltrarealSelfiesStudio() {
  const { credits } = useAppUser();
  const canUsePaidModes = useCanUsePaidModes();
  const gallery = useModeGallery(MODE);
  const { setFrames, refresh } = gallery;
  const person = usePersonReference('/app/ultrareal');
  const [lighting, setLighting] = useState<Lighting>('bright');
  const [frameCount, setFrameCount] = useState(DEFAULT_FRAME_COUNT);
  const visible = useIsModelVisible();
  const modelOptions = MODEL_SLIDER_OPTIONS.filter((option) => visible('ultrareal_selfies', option.value));
  const [renderModel, setRenderModel] = useState<CustomRenderModel>(
    () =>
      modelOptions.find((option) => option.value === DEFAULT_RENDER_MODEL)?.value ??
      modelOptions[0]?.value ??
      DEFAULT_RENDER_MODEL,
  );
  const creditCost = useMemo(
    () => modeCreditCost(definition, { outputs: frameCount, model: renderModel }),
    [frameCount, renderModel],
  );
  const blockedReason = useMemo(() => {
    if (!canUsePaidModes) return 'UltraReal needs a plan.';
    if (!person.reference) return 'Pick a person first.';
    return null;
  }, [canUsePaidModes, person.reference]);
  const run = useModeRun({
    setFrames,
    refresh,
    failureMessage: 'Failed to start UltraReal Selfies.',
    mediaType: 'image',
    resume: { surface: SURFACE, mode: MODE },
  });
  const { start } = run;
  const generate = useCallback(async () => {
    const reference = person.reference;
    if (blockedReason !== null || !reference) {
      if (blockedReason) toast.error(blockedReason);
      return;
    }
    await start({
      v1: {
        mode: MODE,
        surface: SURFACE,
        subjectPersonaId: reference.personaId,
        outputs: frameCount,
        model: renderModel,
        input: {
          lighting,
          ...(reference.baseRefAssetId ? { baseImageAssetId: reference.baseRefAssetId } : {}),
        },
      },
      creditCost,
      frameCount,
    });
  }, [blockedReason, creditCost, frameCount, lighting, person.reference, renderModel, start]);
  return {
    gallery,
    person,
    canUsePaidModes,
    lighting,
    setLighting,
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
