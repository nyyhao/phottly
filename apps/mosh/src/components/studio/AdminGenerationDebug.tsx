'use client';
import { errorMessage } from '@/lib/errors';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { ChevronDown } from '@/components/mosh/icons';
import {
  adminGetRunTraceResponse,
  type AdminGetRunTraceResponse,
  type ProviderCallRecordResponse,
} from '@/contracts/generation';
import { apiClient, paths } from '@/features/api';
import { legacyGenerationModeForRunMode } from './studio.utils';
import { Badge } from '@/components/mosh/badge';
import { CopyButton } from '@/components/mosh/copy-button';
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/mosh/sheet';
import { Spinner } from '@/components/mosh/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/mosh/tabs';
import { cn } from '@/lib/utils';
export type GenerationDebugTab = 'prompt' | 'payload';
type ProviderCall = {
  at: string;
  method: string;
  url: string;
  requestBody: unknown;
  status: number | null;
  durationMs: number | null;
  responseBody: unknown;
  error?: string;
  repeats?: number;
};
type DebugJob = {
  id: string;
  model: string;
  prompt: string | null;
  status: string;
  progress: string | null;
  error_message: string | null;
  num_outputs: number | null;
  credits_cost: number | null;
  provider_task_id: string | null;
  technical_options: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
};
type DebugPayload = {
  job: DebugJob;
  providerLog: {
    calls: ProviderCall[];
    truncated: boolean;
    startedAt: string;
    finishedAt: string | null;
  } | null;
  providerLogError: string | null;
};
type DebugState = {
  generationId: string;
  tab: GenerationDebugTab;
  loading: boolean;
  error: string | null;
  data: DebugPayload | null;
} | null;
function v1CallToProviderCall(call: ProviderCallRecordResponse): ProviderCall {
  const finished = call.finishedAt !== null ? Date.parse(call.finishedAt) : null;
  const started = Date.parse(call.startedAt);
  return {
    at: call.startedAt,
    method: 'POST',
    url: `${call.provider}/${call.stage}`,
    requestBody: call.request,
    status: call.status === 'succeeded' ? 200 : call.status === 'failed' ? 500 : null,
    durationMs: finished !== null ? Math.max(0, Math.round(finished - started)) : null,
    responseBody: null,
    error: call.errorDetail ?? call.errorCode ?? undefined,
  };
}
function v1TraceToDebug(trace: AdminGetRunTraceResponse): DebugPayload {
  const { run, providerCalls } = trace;
  const input =
    typeof run.input === 'object' && run.input !== null ? (run.input as Record<string, unknown>) : null;
  const prompt = input && typeof input.prompt === 'string' ? input.prompt : null;
  const calls = providerCalls.map(v1CallToProviderCall);
  return {
    job: {
      id: run.id,
      model: run.renderModel ?? '',
      prompt,
      status: run.status,
      progress: run.stage,
      error_message: run.failure?.message ?? null,
      num_outputs: run.requestedOutputs,
      credits_cost: run.chargedCredits,
      provider_task_id: null,
      technical_options: input,
      metadata: {
        generationMode: legacyGenerationModeForRunMode(run.mode),
        renderModel: run.renderModel,
        surface: run.surface,
        subjectPersonaId: run.subjectPersonaId,
      },
      created_at: run.createdAt,
      started_at: run.startedAt,
      completed_at: run.finishedAt,
    },
    providerLog:
      calls.length > 0
        ? {
            calls,
            truncated: false,
            startedAt: providerCalls[0]!.startedAt,
            finishedAt: providerCalls[providerCalls.length - 1]!.finishedAt,
          }
        : null,
    providerLogError: calls.length === 0 ? 'No provider calls recorded for this run.' : null,
  };
}
export function useAdminGenerationDebug() {
  const [debug, setDebug] = useState<DebugState>(null);
  const openGenerationDebug = useCallback(async (generationId: string, tab: GenerationDebugTab) => {
    setDebug({ generationId, tab, loading: true, error: null, data: null });
    try {
      const trace = await apiClient.request({
        method: 'GET',
        path: paths.adminRunTrace(generationId),
        response: adminGetRunTraceResponse,
      });
      const payload = v1TraceToDebug(trace);
      setDebug((prev) =>
        prev?.generationId === generationId ? { ...prev, loading: false, data: payload } : prev,
      );
    } catch (error) {
      setDebug((prev) =>
        prev?.generationId === generationId
          ? { ...prev, loading: false, error: errorMessage(error, 'Failed to load generation.') }
          : prev,
      );
    }
  }, []);
  const setTab = useCallback(
    (tab: GenerationDebugTab) => setDebug((prev) => (prev ? { ...prev, tab } : prev)),
    [],
  );
  const closeGenerationDebug = useCallback(() => setDebug(null), []);
  return { generationDebug: debug, openGenerationDebug, setGenerationDebugTab: setTab, closeGenerationDebug };
}
const PROMPT_KEY = /^(prompt|negative_prompt|content|text|system|instruction|instructions|theme)$/i;
function collectPrompts(
  value: unknown,
  path = '',
  out: Array<{
    path: string;
    text: string;
  }> = [],
  depth = 0,
) {
  if (depth > 10) return out;
  if (typeof value === 'string') {
    const key =
      path
        .split('.')
        .pop()
        ?.replace(/\[\d+\]$/, '') ?? '';
    if (PROMPT_KEY.test(key) && value.trim()) out.push({ path, text: value });
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => collectPrompts(entry, `${path}[${index}]`, out, depth + 1));
    return out;
  }
  if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      collectPrompts(entry, path ? `${path}.${key}` : key, out, depth + 1);
    }
  }
  return out;
}
function describeCall(call: ProviderCall) {
  try {
    const url = new URL(call.url);
    return `${call.method} ${url.host}${url.pathname}`;
  } catch {
    return `${call.method} ${call.url}`;
  }
}
function modelOf(call: ProviderCall): string | null {
  const body = call.requestBody as {
    model?: unknown;
  } | null;
  return body && typeof body === 'object' && typeof body.model === 'string' ? body.model : null;
}
function Json({ value }: { value: unknown }) {
  const text = useMemo(() => (typeof value === 'string' ? value : JSON.stringify(value, null, 2)), [value]);
  return (
    <div className="relative">
      <div className="absolute right-2 top-2">
        <CopyButton value={text} label="Copy" iconOnly variant="soft" size="sm" />
      </div>
      <pre className="max-h-[360px] overflow-auto rounded-mosh-md bg-mosh-bg p-3 pr-12 font-mono text-[11.5px] leading-relaxed text-white/80 ring-1 ring-inset ring-white/[0.06]">
        {text}
      </pre>
    </div>
  );
}
function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <p className="mosh-kicker text-[10.5px] text-mosh-faint">{title}</p>
        {aside}
      </div>
      {children}
    </section>
  );
}
function CallCard({ call, index }: { call: ProviderCall; index: number }) {
  const [open, setOpen] = useState(index === 0);
  const ok = call.status !== null && call.status < 400 && !call.error;
  return (
    <div className="overflow-hidden rounded-mosh-md bg-mosh-raised ring-1 ring-inset ring-mosh-raised-line">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="mosh-focus-inset flex w-full items-center gap-2.5 px-3.5 py-3 text-left hover:bg-mosh-fg/[0.03]"
      >
        <Badge size="sm" variant={ok ? 'soft' : 'danger'} className="normal-case tracking-normal tabular-nums">
          {call.error ? 'ERR' : (call.status ?? '…')}
        </Badge>
        <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-mosh-fg/85">{describeCall(call)}</span>
        {call.repeats && call.repeats > 1 ? (
          <span className="shrink-0 text-[11px] font-semibold text-mosh-faint">×{call.repeats}</span>
        ) : null}
        {call.durationMs !== null ? (
          <span className="shrink-0 text-[11px] font-semibold tabular-nums text-mosh-faint">
            {call.durationMs}ms
          </span>
        ) : null}
        <ChevronDown
          className={cn('h-4 w-4 shrink-0 text-mosh-faint transition-transform', open && 'rotate-180')}
        />
      </button>
      {open ? (
        <div className="space-y-3 border-t border-mosh-line px-3.5 pb-3.5 pt-3">
          {call.error ? <p className="text-[12px] font-semibold text-mosh-danger-text">{call.error}</p> : null}
          <Section title="Request body">
            <Json value={call.requestBody ?? '(no body)'} />
          </Section>
          <Section
            title={call.repeats && call.repeats > 1 ? `Latest response (of ${call.repeats} polls)` : 'Response'}
          >
            <Json value={call.responseBody ?? '(no JSON response)'} />
          </Section>
        </div>
      ) : null}
    </div>
  );
}
export function AdminGenerationDebugSheet({
  debug,
  onTabChange,
  onClose,
}: {
  debug: DebugState;
  onTabChange: (tab: GenerationDebugTab) => void;
  onClose: () => void;
}) {
  const data = debug?.data ?? null;
  const job = data?.job ?? null;
  const calls = useMemo(() => data?.providerLog?.calls ?? [], [data]);
  const metadata = (job?.metadata ?? {}) as Record<string, unknown>;
  const sentPrompts = useMemo(
    () =>
      calls.flatMap((call, index) =>
        call.method === 'GET' ? [] : collectPrompts(call.requestBody).map((entry) => ({ ...entry, index, call })),
      ),
    [calls],
  );
  const queuedPrompts = useMemo(() => collectPromptsLoose(job?.technical_options ?? null), [job]);
  const subtitle = job
    ? [metadata.generationMode, metadata.renderModel ?? job.model, job.status].filter(Boolean).join(' · ')
    : undefined;
  return (
    <Sheet open={debug !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent side="auto" size="lg">
        <SheetHeader>
          <SheetTitle>Generation debug</SheetTitle>
          {subtitle ? <p className="mt-1.5 text-[13px] text-mosh-muted">{subtitle}</p> : null}
        </SheetHeader>
        <SheetBody>
          {debug ? (
            <div className="space-y-4 pb-6">
              <Tabs
                value={debug.tab}
                onValueChange={(value) => onTabChange(value as GenerationDebugTab)}
                variant="pill"
                size="sm"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <TabsList aria-label="Debug view">
                    <TabsTrigger value="prompt">Prompt</TabsTrigger>
                    <TabsTrigger value="payload">Payload</TabsTrigger>
                  </TabsList>
                  <span className="ml-auto font-mono text-[11px] text-mosh-faint">{debug.generationId}</span>
                  {data ? (
                    <CopyButton
                      value={() => JSON.stringify(data, null, 2)}
                      label="Copy all"
                      variant="soft"
                      size="sm"
                    />
                  ) : null}
                </div>

                {debug.loading ? (
                  <p className="mt-4 flex items-center gap-2 text-[13px] text-mosh-muted">
                    <Spinner size="sm" />
                    Loading…
                  </p>
                ) : null}
                {debug.error ? (
                  <p className="mt-4 text-[13px] font-semibold text-mosh-danger-text">{debug.error}</p>
                ) : null}

                {job && job.error_message ? (
                  <p className="mt-4 rounded-mosh-md bg-mosh-danger-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-mosh-danger-text ring-1 ring-inset ring-mosh-danger/30">
                    {job.error_message}
                  </p>
                ) : null}

                {job && !data?.providerLog ? (
                  <p className="mt-4 rounded-mosh-md bg-mosh-fg/[0.04] px-3.5 py-2.5 text-[12.5px] text-mosh-muted">
                    {data?.providerLogError ??
                      'No provider log for this job. Calls are recorded by workers running this build, so older jobs and jobs run elsewhere have none.'}
                  </p>
                ) : null}

                <TabsContent value="prompt" className="mt-4">
                  {job ? (
                    <div className="space-y-5">
                      {sentPrompts.length > 0 ? (
                        <Section title={`Sent to providers (${sentPrompts.length})`}>
                          <div className="space-y-2.5">
                            {sentPrompts.map((entry, position) => (
                              <div
                                key={`${entry.index}-${entry.path}-${position}`}
                                className="rounded-mosh-md bg-mosh-raised p-3.5 ring-1 ring-inset ring-mosh-raised-line"
                              >
                                <div className="mb-2 flex items-center justify-between gap-3">
                                  <span className="min-w-0 truncate font-mono text-[11px] text-mosh-faint">
                                    #{entry.index + 1} {modelOf(entry.call) ?? describeCall(entry.call)} ·{' '}
                                    {entry.path}
                                  </span>
                                  <CopyButton value={entry.text} label="Copy" iconOnly variant="soft" size="sm" />
                                </div>
                                <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-mosh-fg/90">
                                  {entry.text}
                                </p>
                              </div>
                            ))}
                          </div>
                        </Section>
                      ) : null}
                      {queuedPrompts.length > 0 ? (
                        <Section title="Queued with the job">
                          <div className="space-y-2.5">
                            {queuedPrompts.map((entry) => (
                              <div
                                key={entry.path}
                                className="rounded-mosh-md bg-mosh-raised p-3.5 ring-1 ring-inset ring-mosh-raised-line"
                              >
                                <div className="mb-2 flex items-center justify-between gap-3">
                                  <span className="font-mono text-[11px] text-mosh-faint">{entry.path}</span>
                                  <CopyButton value={entry.text} label="Copy" iconOnly variant="soft" size="sm" />
                                </div>
                                <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-mosh-fg/90">
                                  {entry.text}
                                </p>
                              </div>
                            ))}
                          </div>
                        </Section>
                      ) : null}
                      {sentPrompts.length === 0 && queuedPrompts.length === 0 ? (
                        <p className="text-[13px] text-mosh-muted">No prompt recorded for this job.</p>
                      ) : null}
                    </div>
                  ) : null}
                </TabsContent>

                <TabsContent value="payload" className="mt-4">
                  {job ? (
                    <div className="space-y-5">
                      <Section
                        title={`Provider calls (${calls.length}${data?.providerLog?.truncated ? ', truncated' : ''})`}
                      >
                        {calls.length > 0 ? (
                          <div className="space-y-2">
                            {calls.map((call, index) => (
                              <CallCard key={`${call.at}-${index}`} call={call} index={index} />
                            ))}
                          </div>
                        ) : (
                          <p className="text-[12.5px] text-mosh-faint">None recorded.</p>
                        )}
                      </Section>
                      <Section title="Queued job: technical options">
                        <Json value={job.technical_options} />
                      </Section>
                      <Section title="Job metadata">
                        <Json value={job.metadata} />
                      </Section>
                    </div>
                  ) : null}
                </TabsContent>
              </Tabs>
            </div>
          ) : null}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
function collectPromptsLoose(options: Record<string, unknown> | null) {
  if (!options) return [];
  return Object.entries(options)
    .filter(([key, value]) => typeof value === 'string' && value.trim() && /prompt|theme|scene|caption/i.test(key))
    .map(([key, value]) => ({ path: key, text: value as string }));
}
