'use client';
import { useAiConsent } from '@/providers/AiConsentContext';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppUser } from '@/providers/AppUserContext';
import { useCreditPaywall } from '@/providers/CreditPaywallContext';
import { toast } from '@/components/mosh/toast';
import { listRunsResponse, type ImagePromptDocumentResponse } from '@/contracts/generation';
import { planAllowsImageToJson } from '@/config/subscription-plans';
import { apiClient, paths } from '@/features/api/index';
import { getNanoBanana2PlatformCreditCost } from '@/lib/pricing/platform-economics';
import type { ModeFrame } from '@/modes/_kit/use-mode-gallery';
import { useModeRun } from '@/modes/_kit/use-mode-run';
import { uploadModePhoto } from '@/modes/_kit/upload-mode-photo';
const HISTORY_LIMIT = 30;
export const IMAGE_TO_JSON_INSTRUCTIONS_MAX_LENGTH = 2000;
export type ImageToJsonStyle = 'classic' | 'smartphone';
export type JsonRunCard = {
  runId: string;
  createdAt: string;
  title: string | null;
  document: ImagePromptDocumentResponse;
  referenceAssetId: string | null;
  assetId: string | null;
  deliveryUrl: string | null;
};
export function useImageToJson() {
  const { ensureConsent } = useAiConsent();
  const { credits, subscriptionPlan, isAdmin } = useAppUser();
  const { openCreditPaywall } = useCreditPaywall();
  const [cards, setCards] = useState<JsonRunCard[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [pending, setPending] = useState<ModeFrame[]>([]);
  const seq = useRef(0);
  const refresh = useCallback(() => {
    const requestSeq = ++seq.current;
    apiClient
      .request({
        method: 'GET',
        path: paths.runs(),
        query: { surface: 'json', limit: HISTORY_LIMIT },
        response: listRunsResponse,
      })
      .then((page) => {
        if (requestSeq !== seq.current) return;
        const rows = page.items
          .filter((run) => run.mode === 'image_to_json')
          .flatMap((run) => {
            const slot = run.slots[0];
            if (!slot?.document) return [];
            return [
              {
                runId: run.id,
                createdAt: run.createdAt,
                title: slot.title,
                document: slot.document,
                referenceAssetId: run.referenceAssetIds[0] ?? null,
                assetId: slot.assetId,
                deliveryUrl: slot.deliveryUrl,
              },
            ];
          });
        setCards(rows);
        setStatus('ready');
      })
      .catch(() => {
        if (requestSeq === seq.current) setStatus('error');
      });
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  const run = useModeRun({
    setFrames: setPending,
    refresh,
    failureMessage: 'Failed to start the analysis.',
    mediaType: 'image',
    resume: { surface: 'json', mode: 'image_to_json' },
  });
  const [reference, setReference] = useState<{
    assetId: string;
    url: string;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [style, setStyle] = useState<ImageToJsonStyle>('classic');
  const upload = useCallback(
    async (file: File) => {
      setUploading(true);
      try {
        if (!(await ensureConsent())) return;
        const photo = await uploadModePhoto(file, 'creation', (requiredCredits) =>
          openCreditPaywall({ requiredCredits, currentCredits: credits }),
        );
        if (photo) setReference({ assetId: photo.assetId, url: photo.url });
      } finally {
        setUploading(false);
      }
    },
    [ensureConsent, credits, openCreditPaywall],
  );
  const creditCost = getNanoBanana2PlatformCreditCost('1K');
  const entitled = isAdmin || planAllowsImageToJson(subscriptionPlan);
  const blockedReason = !entitled
    ? 'Image to JSON is part of the paid plans.'
    : reference
      ? null
      : 'Add a reference photo.';
  const generate = useCallback(async () => {
    if (!reference) {
      toast.error('Add a reference photo first.');
      return;
    }
    const notes = instructions.trim();
    await run.start({
      v1: {
        mode: 'image_to_json',
        surface: 'json',
        outputs: 1,
        model: 'nano-banana-2',
        input: {
          referenceAssetId: reference.assetId,
          style,
          ...(notes ? { instructions: notes } : {}),
        },
      },
      creditCost,
      frameCount: 1,
    });
  }, [creditCost, instructions, reference, run, style]);
  const remove = useCallback(async (runId: string) => {
    try {
      await apiClient.request({ method: 'DELETE', path: paths.run(runId) });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete this run.');
      return;
    }
    setCards((prev) => prev.filter((card) => card.runId !== runId));
  }, []);
  return {
    cards,
    pending,
    status,
    refresh,
    remove,
    reference,
    setReference,
    uploading,
    upload,
    instructions,
    setInstructions,
    style,
    setStyle,
    creditCost,
    credits,
    entitled,
    blockedReason,
    generate,
    submitting: run.submitting,
    generating: run.generating,
    openCreditPaywall,
  };
}
