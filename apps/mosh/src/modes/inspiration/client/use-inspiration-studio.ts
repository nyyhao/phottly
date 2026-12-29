'use client';
import { useIsModelVisible } from '@/modes/_kit/mode-visibility';
import { MULTI_REFERENCE_MODELS } from '@/modes/_kit/ModeControls';
import { useAiConsent } from '@/providers/AiConsentContext';
import { useCallback, useMemo, useState } from 'react';
import { useAppUser } from '@/providers/AppUserContext';
import { useCreditPaywall } from '@/providers/CreditPaywallContext';
import { toast } from '@/components/mosh/toast';
import { COMPOSER_MODE_SPEC, INITIAL_COMPOSER_SETTINGS } from '@/components/studio/composer-spec';
import type { CustomRenderModel } from '@/components/studio/studio-conversation-tab.types';
import { modeCreditCost } from '@/modes/_kit/credit-cost';
import { useModeGallery } from '@/modes/_kit/use-mode-gallery';
import { useModeRun } from '@/modes/_kit/use-mode-run';
import { uploadModePhoto, type UploadedPhoto } from '@/modes/_kit/upload-mode-photo';
import { definition } from '../definition';
export type { UploadedPhoto } from '@/modes/_kit/upload-mode-photo';
export function useInspirationStudio() {
  const { ensureConsent } = useAiConsent();
  const { credits } = useAppUser();
  const { openCreditPaywall } = useCreditPaywall();
  const gallery = useModeGallery('inspiration', { surface: 'inspiration' });
  const { setFrames, refresh } = gallery;
  const [inspo, setInspo] = useState<UploadedPhoto | null>(null);
  const [person, setPerson] = useState<UploadedPhoto | null>(null);
  const [uploading, setUploading] = useState<null | 'inspo' | 'person'>(null);
  const [frameCount, setFrameCount] = useState(INITIAL_COMPOSER_SETTINGS.inspiration.frameCount);
  const visible = useIsModelVisible();
  const modelOptions = MULTI_REFERENCE_MODELS.filter((option) => visible('inspiration', option.value));
  const [renderModel, setRenderModel] = useState<CustomRenderModel>(
    () =>
      modelOptions.find((option) => option.value === INITIAL_COMPOSER_SETTINGS.inspiration.renderModel)?.value ??
      modelOptions[0]?.value ??
      INITIAL_COMPOSER_SETTINGS.inspiration.renderModel,
  );
  const upload = useCallback(
    async (slot: 'inspo' | 'person', file: File) => {
      setUploading(slot);
      try {
        if (!(await ensureConsent())) return;
        const photo = await uploadModePhoto(file, slot === 'person' ? 'avatar' : 'creation', (requiredCredits) =>
          openCreditPaywall({ requiredCredits, currentCredits: credits }),
        );
        if (!photo) return;
        if (slot === 'person') setPerson(photo);
        else setInspo(photo);
      } finally {
        setUploading(null);
      }
    },
    [ensureConsent, credits, openCreditPaywall],
  );
  const creditCost = useMemo(
    () => modeCreditCost(definition, { outputs: frameCount, model: renderModel }),
    [frameCount, renderModel],
  );
  const blockedReason = useMemo(() => {
    if (!person) return 'Add a photo of the person first.';
    if (!inspo) return 'Add an inspo photo first.';
    return null;
  }, [inspo, person]);
  const run = useModeRun({
    setFrames,
    refresh,
    failureMessage: COMPOSER_MODE_SPEC.inspiration.failureMessage,
    mediaType: 'image',
    resume: { surface: 'inspiration', mode: 'inspiration' },
  });
  const { start } = run;
  const generate = useCallback(async () => {
    if (blockedReason !== null || !person || !inspo) {
      if (blockedReason) toast.error(blockedReason);
      return;
    }
    await start({
      v1: {
        mode: 'inspiration',
        surface: 'inspiration',
        subjectPersonaId: person.assetId,
        outputs: frameCount,
        model: renderModel,
        input: { inspirationAssetId: inspo.assetId },
      },
      creditCost,
      frameCount,
    });
  }, [blockedReason, creditCost, frameCount, inspo, person, renderModel, start]);
  return {
    gallery,
    inspo,
    person,
    uploading,
    upload,
    clearInspo: () => setInspo(null),
    clearPerson: () => setPerson(null),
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
