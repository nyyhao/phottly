import { useEffect, useRef } from 'react';
import { GENERATION_STATUS_POLL_MS } from './studio.constants';
import {
  fetchGenerationStatusBatch,
  getAdaptivePollDelayMs,
  type GenerationStatusPayload,
} from './generation-status-poll';
import { mergePhotoshootLists, runViewToPhotoshoot } from './studio.utils';
import type { Photoshoot } from './studio.types';
type UseGenerationPollingOptions = {
  pendingGenerationIdsKey: string;
  trackedPhotoshootGenerationIdRef: React.RefObject<string | null>;
  trackedSelfiesGenerationIdRef: React.RefObject<string | null>;
  onPhotoshoots: (update: (prev: Photoshoot[]) => Photoshoot[]) => void;
  onPhotoshootGenerationSettled: () => void;
  onSelfiesGenerationSettled: () => void;
  onCredits: (credits: number) => void;
  onRefreshAssets: () => void;
};
export function useGenerationPolling({
  pendingGenerationIdsKey,
  trackedPhotoshootGenerationIdRef,
  trackedSelfiesGenerationIdRef,
  onPhotoshoots,
  onPhotoshootGenerationSettled,
  onSelfiesGenerationSettled,
  onCredits,
  onRefreshAssets,
}: UseGenerationPollingOptions): void {
  const handlers = useRef({
    onPhotoshoots,
    onPhotoshootGenerationSettled,
    onSelfiesGenerationSettled,
    onCredits,
    onRefreshAssets,
  });
  useEffect(() => {
    handlers.current = {
      onPhotoshoots,
      onPhotoshootGenerationSettled,
      onSelfiesGenerationSettled,
      onCredits,
      onRefreshAssets,
    };
  }, [onCredits, onPhotoshootGenerationSettled, onSelfiesGenerationSettled, onPhotoshoots, onRefreshAssets]);
  const saveLockRef = useRef<Record<string, boolean>>({});
  useEffect(() => {
    if (!pendingGenerationIdsKey) {
      return;
    }
    const generationIds = pendingGenerationIdsKey.split('|');
    let cancelled = false;
    let unchangedRounds = 0;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const pollGeneration = async (generationId: string, payload: GenerationStatusPayload) => {
      try {
        if (cancelled) {
          return;
        }
        const nextStatus = payload.status ?? 'pending';
        const jobMeta =
          payload.metadata && typeof payload.metadata === 'object'
            ? (payload.metadata as Record<string, unknown>)
            : {};
        handlers.current.onPhotoshoots((prev) => {
          let changed = false;
          const next = prev.map((shoot) => {
            if (shoot.sourceGenerationId !== generationId) {
              return shoot;
            }
            const successfulFromJob =
              typeof jobMeta.successfulFrameCount === 'number' && Number.isFinite(jobMeta.successfulFrameCount)
                ? Math.max(0, Math.round(jobMeta.successfulFrameCount))
                : null;
            const nextFrameCount =
              successfulFromJob !== null && shoot.frames.length === 0
                ? Math.max(shoot.frameCount, successfulFromJob)
                : shoot.frameCount;
            const priorMeta = (shoot.metadata ?? {}) as Record<string, unknown>;
            const sameStatus =
              shoot.generationStatus === nextStatus &&
              priorMeta.generationStatus === nextStatus &&
              shoot.frameCount === nextFrameCount;
            if (sameStatus) {
              return shoot;
            }
            changed = true;
            const nextMetadata = {
              ...priorMeta,
              ...jobMeta,
              generationStatus: nextStatus,
            };
            return {
              ...shoot,
              generationStatus: nextStatus,
              metadata: nextMetadata,
              ...(successfulFromJob !== null && shoot.frames.length === 0
                ? { frameCount: Math.max(shoot.frameCount, successfulFromJob) }
                : {}),
            };
          });
          return changed ? next : prev;
        });
        const activePhotoshootGenerationId = trackedPhotoshootGenerationIdRef.current;
        const activeSelfiesGenerationId = trackedSelfiesGenerationIdRef.current;
        if (typeof payload.creditsRemaining === 'number' && Number.isFinite(payload.creditsRemaining)) {
          handlers.current.onCredits(Math.max(0, payload.creditsRemaining));
        }
        if (nextStatus === 'success') {
          if (saveLockRef.current[generationId]) {
            return;
          }
          saveLockRef.current[generationId] = true;
          try {
            if (payload.run) {
              const photoshoot = runViewToPhotoshoot(payload.run);
              handlers.current.onPhotoshoots((prev) => mergePhotoshootLists([photoshoot], prev));
              if (generationId === trackedPhotoshootGenerationIdRef.current) {
                handlers.current.onPhotoshootGenerationSettled();
              }
              handlers.current.onRefreshAssets();
            }
          } catch {
            console.error('Failed to fold finished run into the pool');
          } finally {
            saveLockRef.current[generationId] = false;
          }
        }
        if (nextStatus === 'failed' && generationId === activePhotoshootGenerationId) {
          handlers.current.onPhotoshootGenerationSettled();
        }
        if (nextStatus === 'failed' && generationId === activeSelfiesGenerationId) {
          handlers.current.onSelfiesGenerationSettled();
        }
      } catch {
        console.error('Failed to poll photoshoot generation status');
      }
    };
    const runPoll = async () => {
      if (cancelled) return;
      try {
        const payloads = await fetchGenerationStatusBatch(generationIds);
        await Promise.all(payloads.map((payload) => pollGeneration(payload.generationId, payload)));
        unchangedRounds = payloads.length > 0 ? unchangedRounds + 1 : unchangedRounds;
      } catch {
        console.error('Failed to poll photoshoot generation status batch');
      }
      if (!cancelled) {
        timeoutId = setTimeout(runPoll, getAdaptivePollDelayMs(unchangedRounds, GENERATION_STATUS_POLL_MS));
      }
    };
    void runPoll();
    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [pendingGenerationIdsKey, trackedPhotoshootGenerationIdRef, trackedSelfiesGenerationIdRef]);
}
