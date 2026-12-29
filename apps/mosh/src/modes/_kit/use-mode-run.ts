'use client';
import { errorMessage } from '@/lib/errors';
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useAppUser } from '@/providers/AppUserContext';
import { useAiConsent } from '@/providers/AiConsentContext';
import { useCreditPaywall } from '@/providers/CreditPaywallContext';
import { toast } from '@/components/mosh/toast';
import { meResponse } from '@/contracts/accounts';
import {
  listRunsResponse,
  startRunResponse,
  type ModeKey,
  type StartRunBody,
  type Surface,
} from '@/contracts/generation';
import { ApiError, apiClient, newIdempotencyKey, paths } from '@/features/api/index';
import { fetchGenerationStatusBatch, getAdaptivePollDelayMs } from '@/components/studio/generation-status-poll';
import { GENERATION_STATUS_POLL_MS } from '@/components/studio/studio.constants';
import type { ModeFrame } from './use-mode-gallery';
export type ModeRun = {
  generationId: string;
  frameCount: number;
};
function placeholderPrefix(generationId: string): string {
  return `pending-${generationId}-`;
}
function placeholdersFor(run: ModeRun, createdAt: string, mediaType: ModeFrame['mediaType']): ModeFrame[] {
  return Array.from({ length: Math.max(1, run.frameCount) }, (_, index) => ({
    id: `${placeholderPrefix(run.generationId)}${index}`,
    name: null,
    url: '',
    mediaType,
    posterUrl: null,
    createdAt,
    expiresAt: null,
    pending: true,
  }));
}
export function useModeRun({
  setFrames,
  refresh,
  failureMessage,
  mediaType,
  resume,
}: {
  setFrames: Dispatch<SetStateAction<ModeFrame[]>>;
  refresh: () => void;
  failureMessage: string;
  mediaType: ModeFrame['mediaType'];
  resume?: {
    surface: Surface;
    mode?: ModeKey;
  };
}) {
  const { credits, setCredits } = useAppUser();
  const { ensureConsent } = useAiConsent();
  const { openCreditPaywall } = useCreditPaywall();
  const [submitting, setSubmitting] = useState(false);
  const [runs, setRuns] = useState<ModeRun[]>([]);
  const watchedIds = useRef(new Set<string>());
  const submitLock = useRef(false);
  const watch = useCallback(
    (next: ModeRun[]) => {
      const added = next.filter((run) => !watchedIds.current.has(run.generationId));
      if (added.length === 0) return;
      for (const run of added) watchedIds.current.add(run.generationId);
      const now = new Date().toISOString();
      setFrames((frames) => [...added.flatMap((run) => placeholdersFor(run, now, mediaType)), ...frames]);
      setRuns((prev) => [...prev, ...added]);
    },
    [mediaType, setFrames],
  );
  const resumeSurface = resume?.surface;
  const resumeMode = resume?.mode;
  useEffect(() => {
    if (!resumeSurface) return;
    let cancelled = false;
    void (async () => {
      try {
        const page = await apiClient.request({
          method: 'GET',
          path: paths.runs(),
          query: { surface: resumeSurface, limit: 20 },
          response: listRunsResponse,
        });
        if (cancelled) return;
        const open = page.items.filter(
          (run) =>
            (run.status === 'queued' || run.status === 'running') &&
            (resumeMode === undefined || run.mode === resumeMode),
        );
        watch(open.map((run) => ({ generationId: run.id, frameCount: run.requestedOutputs })));
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [resumeMode, resumeSurface, watch]);
  const start = useCallback(
    async ({
      v1,
      creditCost,
      frameCount,
    }: {
      v1: StartRunBody;
      creditCost: number;
      frameCount: number;
    }): Promise<boolean> => {
      if (submitLock.current) return false;
      submitLock.current = true;
      setSubmitting(true);
      try {
        if (!(await ensureConsent())) return false;
        if (creditCost > 0 && typeof credits === 'number' && credits < creditCost) {
          openCreditPaywall({
            requiredCredits: creditCost,
            currentCredits: credits,
          });
          return false;
        }
        const run = await apiClient.request({
          method: 'POST',
          path: paths.runs(),
          body: v1,
          response: startRunResponse,
          idempotencyKey: newIdempotencyKey(),
        });
        try {
          const me = await apiClient.request({
            method: 'GET',
            path: paths.me(),
            response: meResponse,
          });
          setCredits(Math.max(0, me.creditsBalance));
        } catch {}
        watch([{ generationId: run.runId, frameCount }]);
        return true;
      } catch (error) {
        if (error instanceof ApiError && error.status === 402) {
          openCreditPaywall({
            requiredCredits: typeof error.details?.requested === 'number' ? error.details.requested : creditCost,
            currentCredits: credits,
          });
        } else {
          toast.error(errorMessage(error, failureMessage));
        }
        return false;
      } finally {
        submitLock.current = false;
        setSubmitting(false);
      }
    },
    [credits, ensureConsent, failureMessage, openCreditPaywall, setCredits, watch],
  );
  const runIdsKey = runs.map((run) => run.generationId).join(',');
  useEffect(() => {
    const generationIds = runIdsKey ? runIdsKey.split(',') : [];
    if (generationIds.length === 0) return;
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let unchangedRounds = 0;
    const finishRun = (generationId: string) => {
      watchedIds.current.delete(generationId);
      const prefix = placeholderPrefix(generationId);
      setFrames((prev) => prev.filter((frame) => !frame.id.startsWith(prefix)));
      setRuns((prev) => prev.filter((run) => run.generationId !== generationId));
    };
    const poll = async () => {
      if (cancelled) return;
      let changed = false;
      try {
        const payloads = await fetchGenerationStatusBatch(generationIds);
        if (cancelled) return;
        for (const payload of payloads) {
          if (!generationIds.includes(payload.generationId)) continue;
          if (typeof payload.creditsRemaining === 'number' && Number.isFinite(payload.creditsRemaining)) {
            setCredits(Math.max(0, payload.creditsRemaining));
          }
          const runStatus = payload.run?.status;
          if (runStatus === 'completed') {
            finishRun(payload.generationId);
            refresh();
            changed = true;
          } else if (runStatus === 'cancelled') {
            finishRun(payload.generationId);
            refresh();
            changed = true;
          } else if (runStatus === 'failed' || (runStatus === undefined && payload.status === 'failed')) {
            finishRun(payload.generationId);
            toast.error(payload.errorMessage ?? 'That run failed. Your credits were refunded.');
            changed = true;
          }
        }
      } catch {}
      if (changed || cancelled) return;
      unchangedRounds += 1;
      timeoutId = setTimeout(poll, getAdaptivePollDelayMs(unchangedRounds, GENERATION_STATUS_POLL_MS));
    };
    void poll();
    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [refresh, runIdsKey, setCredits, setFrames]);
  return {
    start,
    watch,
    submitting,
    generating: runs.length > 0,
  };
}
