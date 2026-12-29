import { useEffect, useMemo, useRef } from 'react';
import type { StudioAsset } from './studio.types';
import {
  fetchGenerationStatusBatch,
  getAdaptivePollDelayMs,
  type GenerationStatusPayload,
} from './generation-status-poll';
import { GENERATION_STATUS_POLL_MS } from './studio.constants';
interface UseVideoPollingArgs {
  videos: StudioAsset[];
  setVideos: React.Dispatch<React.SetStateAction<StudioAsset[]>>;
  videoGenerationId: string | null;
  setVideoGenerationId: React.Dispatch<React.SetStateAction<string | null>>;
  setCredits: (credits: number) => void;
  refreshAssets: () => Promise<void>;
}
export function useVideoPolling({
  videos,
  setVideos,
  videoGenerationId,
  setVideoGenerationId,
  setCredits,
  refreshAssets,
}: UseVideoPollingArgs): void {
  const videoGenerationIdRef = useRef(videoGenerationId);
  videoGenerationIdRef.current = videoGenerationId;
  const pendingVideoGenerationIdsKey = useMemo(() => {
    const ids = videos
      .filter((v) => {
        const meta = v.metadata as {
          generationStatus?: string;
        } | null;
        return meta?.generationStatus === 'pending' || meta?.generationStatus === 'processing';
      })
      .map((v) => v.sourceGenerationId)
      .filter((id): id is string => Boolean(id));
    return [...new Set(ids)].sort().join('|');
  }, [videos]);
  const pendingVideoGenerationIds = useMemo(
    () => (pendingVideoGenerationIdsKey ? pendingVideoGenerationIdsKey.split('|') : []),
    [pendingVideoGenerationIdsKey],
  );
  useEffect(() => {
    const idsToTrack = new Set<string>();
    if (videoGenerationIdRef.current) idsToTrack.add(videoGenerationIdRef.current);
    for (const id of pendingVideoGenerationIds) idsToTrack.add(id);
    const generationIds = Array.from(idsToTrack);
    if (generationIds.length === 0) return;
    let cancelled = false;
    let unchangedRounds = 0;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const pollVideo = async (generationId: string, payload: GenerationStatusPayload) => {
      try {
        if (cancelled) return;
        const nextStatus = payload.status ?? 'pending';
        const outputUrl =
          (Array.isArray(payload.imageUrls) ? payload.imageUrls.find(Boolean) : null) ??
          (Array.isArray(payload.originalImageUrls) ? payload.originalImageUrls.find(Boolean) : null) ??
          payload.imageUrl ??
          payload.originalImageUrl ??
          '';
        const activeVideoGenerationId = videoGenerationIdRef.current;
        setVideos((prev) => {
          let changed = false;
          const next = prev.map((v) => {
            if (v.sourceGenerationId !== generationId) return v;
            const priorMeta = (v.metadata ?? {}) as Record<string, unknown>;
            const nextUrl = outputUrl || v.url;
            if (priorMeta.generationStatus === nextStatus && v.url === nextUrl) {
              return v;
            }
            changed = true;
            return {
              ...v,
              url: nextUrl,
              metadata: {
                ...(payload.metadata ?? {}),
                ...priorMeta,
                generationStatus: nextStatus,
              },
            };
          });
          return changed ? next : prev;
        });
        if (typeof payload.creditsRemaining === 'number' && Number.isFinite(payload.creditsRemaining)) {
          setCredits(Math.max(0, payload.creditsRemaining));
        }
        if (nextStatus === 'success') {
          void refreshAssets();
          if (generationId === activeVideoGenerationId) {
            setVideoGenerationId(null);
          }
        }
        if (nextStatus === 'failed') {
          setVideos((prev) =>
            prev.filter((v) => !v.id.startsWith('pending-') || v.sourceGenerationId !== generationId),
          );
          if (generationId === activeVideoGenerationId) {
            setVideoGenerationId(null);
          }
        }
      } catch {
        console.error('Failed to poll video generation status');
      }
    };
    const runPoll = async () => {
      if (cancelled) return;
      try {
        const payloads = await fetchGenerationStatusBatch(generationIds);
        await Promise.all(payloads.map((payload) => pollVideo(payload.generationId, payload)));
        unchangedRounds = payloads.length > 0 ? unchangedRounds + 1 : unchangedRounds;
      } catch {
        console.error('Failed to poll video generation status batch');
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
  }, [pendingVideoGenerationIds, videoGenerationId, refreshAssets, setCredits, setVideoGenerationId, setVideos]);
}
