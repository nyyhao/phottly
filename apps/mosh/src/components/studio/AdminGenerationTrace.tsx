'use client';
import { useEffectEvent, useEffect, useMemo, useState } from 'react';
import {
  adminGetRunTraceResponse,
  type AdminGetRunTraceResponse,
  type ProviderCallRecordResponse,
} from '@/contracts/generation';
import { apiClient, paths } from '@/features/api';
import { Badge } from '@/components/mosh/badge';
import { cn } from '@/lib/utils';
import type { TimelineItem } from './studio-conversation-tab.types';
type FrameTrace = {
  frame: number;
  phase: 'submitting' | 'polling' | 'falling-back' | 'done' | 'failed';
  provider: string | null;
  model: string | null;
  taskId: string | null;
  polls: number;
  fallbackReason: string | null;
  error: string | null;
  resultUrls: string[];
  startedAt: string;
  updatedAt: string;
};
type GenerationTrace = {
  phase: string;
  phaseDetail: string | null;
  phaseAt: string;
  frames: FrameTrace[];
  events: Array<{
    at: string;
    frame: number | null;
    text: string;
  }>;
};
export type AdminGenerationTrace = GenerationTrace & {
  startedAt: string;
  finishedAt: string | null;
  outputs?: Array<{
    provider: string;
    model: string | null;
    fallback: boolean;
    frame: number;
  } | null>;
};
type AdminFrameTrace = AdminGenerationTrace['frames'][number];
function framePhase(call: ProviderCallRecordResponse): FrameTrace['phase'] {
  switch (call.status) {
    case 'submitted':
      return 'polling';
    case 'succeeded':
      return 'done';
    default:
      return 'failed';
  }
}
function v1TraceToAdmin(trace: AdminGetRunTraceResponse): AdminGenerationTrace {
  const { run, providerCalls } = trace;
  const bySlot = new Map<number, ProviderCallRecordResponse[]>();
  for (const call of providerCalls) {
    const slot = call.slotIndex ?? 0;
    bySlot.set(slot, [...(bySlot.get(slot) ?? []), call]);
  }
  const frames: FrameTrace[] = [...bySlot.entries()].map(([frame, calls]) => {
    const last = calls[calls.length - 1]!;
    const failedBefore = calls.slice(0, -1).find((call) => call.status === 'failed');
    return {
      frame,
      phase: framePhase(last),
      provider: last.provider,
      model: last.model,
      taskId: last.taskId,
      polls: 0,
      fallbackReason: last.isFallback ? (failedBefore?.errorDetail ?? failedBefore?.errorCode ?? null) : null,
      error: last.status === 'failed' ? (last.errorDetail ?? last.errorCode) : null,
      resultUrls: [],
      startedAt: last.startedAt,
      updatedAt: last.finishedAt ?? last.startedAt,
    };
  });
  return {
    phase:
      run.status === 'completed'
        ? 'done'
        : run.status === 'failed' || run.status === 'cancelled'
          ? 'failed'
          : (run.stage ?? run.status),
    phaseDetail: run.failure?.message ?? null,
    phaseAt: run.finishedAt ?? run.startedAt ?? run.createdAt,
    frames,
    events: [],
    startedAt: run.startedAt ?? run.createdAt,
    finishedAt: run.finishedAt,
    outputs: providerCalls.map((call) =>
      call.status === 'succeeded' && call.slotIndex !== null
        ? { provider: call.provider, model: call.model, fallback: call.isFallback, frame: call.slotIndex }
        : null,
    ),
  };
}
async function fetchTraces(ids: string[]): Promise<Record<string, AdminGenerationTrace | null>> {
  const entries = await Promise.all(
    ids.map(async (id) => {
      try {
        const trace = await apiClient.request({
          method: 'GET',
          path: paths.adminRunTrace(id),
          response: adminGetRunTraceResponse,
        });
        return [id, v1TraceToAdmin(trace)] as const;
      } catch {
        return [id, null] as const;
      }
    }),
  );
  return Object.fromEntries(entries);
}
const POLL_MS = 3000;
const MAX_TRACKED = 40;
function isActive(item: TimelineItem) {
  return (
    item.status === 'pending' ||
    item.status === 'processing' ||
    (item.status === 'success' && item.urls.length === 0)
  );
}
export function useAdminGenerationTraces(items: TimelineItem[], enabled: boolean) {
  const [traces, setTraces] = useState<Record<string, AdminGenerationTrace | null>>({});
  const { activeIds, failedIds } = useMemo(() => {
    if (!enabled) return { activeIds: [] as string[], failedIds: [] as string[] };
    const withJob = items.filter((item) => item.sourceGenerationId);
    const active = withJob.filter(isActive).map((item) => item.sourceGenerationId as string);
    const failed = withJob
      .filter((item) => item.status === 'failed' || (item.status === 'success' && item.urls.length > 0))
      .map((item) => item.sourceGenerationId as string);
    return {
      activeIds: [...new Set(active)].slice(-MAX_TRACKED),
      failedIds: [...new Set(failed)].slice(-MAX_TRACKED),
    };
  }, [enabled, items]);
  const activeKey = activeIds.join(',');
  const failedKey = failedIds.join(',');
  const missingTraces = useEffectEvent((key: string) => key.split(',').filter((id) => !(id in traces)));
  useEffect(() => {
    if (!enabled || !failedKey) return;
    const missing = missingTraces(failedKey);
    if (missing.length === 0) return;
    let cancelled = false;
    void fetchTraces(missing)
      .then((fetched) => {
        if (!cancelled) setTraces((prev) => ({ ...prev, ...fetched }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [enabled, failedKey]);
  useEffect(() => {
    if (!enabled || !activeKey) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const load = async () => {
      try {
        const fetched = await fetchTraces(activeKey.split(','));
        if (!cancelled) setTraces((prev) => ({ ...prev, ...fetched }));
      } catch {}
      if (!cancelled) timer = setTimeout(load, POLL_MS);
    };
    void load();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [enabled, activeKey]);
  return traces;
}
function elapsed(fromIso: string, now: number) {
  const seconds = Math.max(0, Math.round((now - Date.parse(fromIso)) / 1000));
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m${String(seconds % 60).padStart(2, '0')}s`;
}
export type AdminTileStatus = {
  title: string;
  detail: string | null;
  tone: 'active' | 'warn' | 'error' | 'done';
};
export function describeTraceForTile(
  trace: AdminGenerationTrace | null | undefined,
  frame: AdminFrameTrace | undefined,
  now: number,
): AdminTileStatus | null {
  if (!trace) return null;
  if (!frame) {
    return {
      title: trace.phase,
      detail: [trace.phaseDetail, elapsed(trace.phaseAt, now)].filter(Boolean).join(' · '),
      tone: trace.phase === 'failed' ? 'error' : 'active',
    };
  }
  const provider = frame.provider ?? '—';
  const viaFallback = frame.fallbackReason ? ' (fallback)' : '';
  const head = `F${frame.frame + 1} · ${provider}${viaFallback}`;
  switch (frame.phase) {
    case 'submitting':
      return { title: `${head} · submitting`, detail: frame.model, tone: 'active' };
    case 'polling':
      return {
        title: `${head} · rendering ${elapsed(frame.startedAt, now)}`,
        detail: [frame.model, frame.polls ? `${frame.polls} polls` : null, frame.taskId]
          .filter(Boolean)
          .join(' · '),
        tone: frame.fallbackReason ? 'warn' : 'active',
      };
    case 'falling-back':
      return { title: `${head} · failed, trying the next provider`, detail: frame.fallbackReason, tone: 'warn' };
    case 'done':
      return { title: `${head} · done`, detail: frame.model, tone: 'done' };
    case 'failed':
      return { title: `${head} · failed`, detail: frame.error ?? frame.fallbackReason, tone: 'error' };
    default:
      return { title: head, detail: null, tone: 'active' };
  }
}
export function pendingFrames(trace: AdminGenerationTrace | null | undefined) {
  return (trace?.frames ?? []).filter((frame) => frame.phase !== 'done' && frame.phase !== 'failed');
}
export function failedFrames(trace: AdminGenerationTrace | null | undefined) {
  return (trace?.frames ?? []).filter((frame) => frame.phase === 'failed');
}
export function AdminTileStatusStrip({ status }: { status: AdminTileStatus }) {
  return (
    <span
      className={cn(
        'pointer-events-auto absolute inset-x-2 bottom-2 z-20 rounded-mosh-xs px-2.5 py-2 text-left font-mono text-[10.5px] leading-snug backdrop-blur-md',
        status.tone === 'error'
          ? 'bg-mosh-danger/90 text-mosh-danger-fg ring-1 ring-inset ring-mosh-danger-fg/25'
          : status.tone === 'warn'
            ? 'bg-mosh-warn-text/90 text-mosh-bg ring-1 ring-inset ring-mosh-bg/15'
            : 'bg-mosh-ink/60 text-white ring-1 ring-inset ring-white/15',
      )}
      title={[status.title, status.detail].filter(Boolean).join('\n')}
    >
      <span className="block truncate font-bold">{status.title}</span>
      {status.detail ? (
        <span className="mt-0.5 line-clamp-2 block break-words opacity-70">{status.detail}</span>
      ) : null}
    </span>
  );
}
export function AdminProviderBadge({
  output,
}: {
  output: NonNullable<NonNullable<AdminGenerationTrace['outputs']>[number]>;
}) {
  const label = output.provider;
  return (
    <Badge
      size="sm"
      variant={output.fallback ? 'warn' : 'overlay'}
      className={cn(
        'pointer-events-auto absolute left-2 top-2 z-[3] normal-case tracking-normal',
        output.fallback && 'bg-mosh-warn-text/90 text-mosh-bg ring-1 ring-inset ring-mosh-bg/15 backdrop-blur-md',
      )}
      title={[
        `Rendered by ${label}${output.fallback ? ' after another provider failed' : ''}`,
        output.model,
        `frame ${output.frame + 1}`,
      ]
        .filter(Boolean)
        .join('\n')}
    >
      {label}
      {output.fallback ? ' · fallback' : ''}
    </Badge>
  );
}
export function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}
