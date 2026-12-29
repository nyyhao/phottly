'use client';
import { useAiConsent } from '@/providers/AiConsentContext';
import { getRunResponse, regenerateSlotResponse } from '@/contracts/generation';
import { apiClient, newIdempotencyKey, paths } from '@/features/api';
import { errorMessage } from '@/lib/errors';
import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { Photoshoot, StudioToast } from './studio.types';
import {
  accountBlockedToast,
  isAccountBlockMessage,
  isPolicyBlockMessage,
  mergePhotoshootLists,
  policyBlockedToast,
} from './studio.utils';
export function useRegenFrame({
  photoshoots,
  setPhotoshoots,
  setStudioToast,
}: {
  photoshoots: Photoshoot[];
  setPhotoshoots: Dispatch<SetStateAction<Photoshoot[]>>;
  setStudioToast: Dispatch<SetStateAction<StudioToast | null>>;
}) {
  const { ensureConsent } = useAiConsent();
  const [regeneratingAssetIds, setRegeneratingAssetIds] = useState<Set<string>>(new Set());
  const regeneratingAssetIdsRef = useRef<Set<string>>(new Set());
  const handleRegenFrame = useCallback(
    async ({ assetId }: { assetId: string }) => {
      if (regeneratingAssetIdsRef.current.has(assetId)) {
        return;
      }
      if (!(await ensureConsent())) return;
      regeneratingAssetIdsRef.current.add(assetId);
      setRegeneratingAssetIds(new Set(regeneratingAssetIdsRef.current));
      try {
        const shoot = photoshoots.find(
          (candidate) =>
            candidate.frameAssetIds.includes(assetId) || candidate.frames.some((frame) => frame.id === assetId),
        );
        if (!shoot) {
          throw new Error('Failed to start regeneration.');
        }
        const run = await apiClient.request({
          method: 'GET',
          path: paths.run(shoot.id),
          response: getRunResponse,
        });
        const slot = run.slots.find((candidate) => candidate.assetId === assetId);
        if (!slot) {
          throw new Error('Failed to start regeneration.');
        }
        const started = await apiClient.request({
          method: 'POST',
          path: paths.runSlotRegenerations(run.id, slot.index),
          idempotencyKey: newIdempotencyKey(),
          response: regenerateSlotResponse,
        });
        const priorMeta = (shoot.metadata ?? {}) as Record<string, unknown>;
        const pendingShoot: Photoshoot = {
          id: `pending-${started.runId}`,
          title: shoot.title,
          personaAssetId: shoot.personaAssetId,
          productAssetId: shoot.productAssetId,
          frameCount: 0,
          frameAssetIds: [],
          frames: [],
          customCaptions: [],
          sourceGenerationId: started.runId,
          metadata: {
            ...priorMeta,
            generationStatus: 'pending',
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          generationStatus: 'pending',
        };
        setPhotoshoots((prev) => mergePhotoshootLists([pendingShoot], prev));
      } catch (error) {
        const message = errorMessage(error, 'Failed to start regeneration.');
        setStudioToast(
          isAccountBlockMessage(message)
            ? accountBlockedToast(message)
            : isPolicyBlockMessage(message)
              ? policyBlockedToast()
              : { id: Date.now(), title: 'Regen failed', message, intent: 'error' },
        );
      } finally {
        regeneratingAssetIdsRef.current.delete(assetId);
        setRegeneratingAssetIds(new Set(regeneratingAssetIdsRef.current));
      }
    },
    [ensureConsent, photoshoots, setPhotoshoots, setStudioToast],
  );
  return { regeneratingAssetIds, handleRegenFrame };
}
