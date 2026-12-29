'use client';
import { errorMessage } from '@/lib/errors';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from '@/components/mosh/icons';
import { adminProviderUsageResponse, type AdminProviderUsageResponse } from '@/contracts/generation';
import { apiClient, paths } from '@/features/api';
import { Alert, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { Card } from '@/components/mosh/card';
import { Skeleton } from '@/components/mosh/skeleton';
import { Stat } from '@/components/mosh/stat';
type ProviderCount = {
  provider: string;
  succeeded: number;
  fallbacks: number;
  share: number;
};
type ProviderUsageWindow = {
  total: number;
  providers: ProviderCount[];
};
type ProviderUsageResponse = {
  generatedAt: string;
  windows: {
    allTime: ProviderUsageWindow;
    last7Days: ProviderUsageWindow;
    last24Hours: ProviderUsageWindow;
  };
};
type LoadState =
  | {
      status: 'loading';
      data: null;
      error: null;
    }
  | {
      status: 'ready';
      data: ProviderUsageResponse;
      error: null;
    }
  | {
      status: 'error';
      data: null;
      error: string;
    };
function toWindow(report: AdminProviderUsageResponse): ProviderUsageWindow {
  const succeeded = report.calls.filter((entry) => entry.status === 'succeeded');
  const total = succeeded.reduce((sum, entry) => sum + entry.count, 0);
  const providers = [...new Set(succeeded.map((entry) => entry.provider))]
    .map((provider) => {
      const count = succeeded
        .filter((entry) => entry.provider === provider)
        .reduce((sum, entry) => sum + entry.count, 0);
      const fallbacks = report.fallbacks.find((entry) => entry.provider === provider)?.count ?? 0;
      return { provider, succeeded: count, fallbacks, share: total > 0 ? count / total : 0 };
    })
    .sort((a, b) => b.succeeded - a.succeeded);
  return { total, providers };
}
const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_LABELS: Array<{
  key: keyof ProviderUsageResponse['windows'];
  label: string;
}> = [
  { key: 'allTime', label: 'All time' },
  { key: 'last7Days', label: 'Last 7 days' },
  { key: 'last24Hours', label: 'Last 24 hours' },
];
const SEGMENT_TONES = ['bg-mosh-primary', 'bg-mosh-invert', 'bg-mosh-fg/40', 'bg-mosh-fg/20'];
function formatNumber(value: number) {
  return value.toLocaleString();
}
function formatPercent(value: number) {
  return `${Math.round(value * 100)}%`;
}
function ProviderBar({ stats }: { stats: ProviderUsageWindow }) {
  return (
    <div className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-mosh-track">
      {stats.providers.map((entry, index) => (
        <div
          key={entry.provider}
          style={{ width: formatPercent(entry.share) }}
          className={`h-full ${SEGMENT_TONES[index % SEGMENT_TONES.length]}`}
        />
      ))}
    </div>
  );
}
function WindowCard({ label, stats }: { label: string; stats: ProviderUsageWindow }) {
  const busiest = stats.providers[0];
  return (
    <Card size="md">
      <div className="flex items-start justify-between gap-4">
        <Stat label={label} value={formatNumber(stats.total)} hint="successful provider-backed generations" />
        {busiest ? (
          <Badge variant="pink" size="md">
            {formatPercent(busiest.share)} {busiest.provider}
          </Badge>
        ) : null}
      </div>

      <ProviderBar stats={stats} />

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {stats.providers.map((entry) => (
          <div key={entry.provider}>
            <p className="text-[11px] text-mosh-faint">{entry.provider}</p>
            <p className="text-[17px] font-bold text-mosh-fg">{formatNumber(entry.succeeded)}</p>
            {entry.fallbacks > 0 ? (
              <p className="text-[11px] text-mosh-faint">{formatNumber(entry.fallbacks)} as fallback</p>
            ) : null}
          </div>
        ))}
      </div>
    </Card>
  );
}
export function AdminProviderStatsTab() {
  const [state, setState] = useState<LoadState>({ status: 'loading', data: null, error: null });
  const load = useCallback(async () => {
    setState({ status: 'loading', data: null, error: null });
    try {
      const now = Date.now();
      const [allTime, last7Days, last24Hours] = await Promise.all([
        apiClient.request({
          method: 'GET',
          path: paths.adminProviderUsage(),
          query: { since: new Date(0).toISOString() },
          response: adminProviderUsageResponse,
        }),
        apiClient.request({
          method: 'GET',
          path: paths.adminProviderUsage(),
          query: { since: new Date(now - 7 * DAY_MS).toISOString() },
          response: adminProviderUsageResponse,
        }),
        apiClient.request({
          method: 'GET',
          path: paths.adminProviderUsage(),
          query: { since: new Date(now - DAY_MS).toISOString() },
          response: adminProviderUsageResponse,
        }),
      ]);
      setState({
        status: 'ready',
        data: {
          generatedAt: new Date(now).toISOString(),
          windows: {
            allTime: toWindow(allTime),
            last7Days: toWindow(last7Days),
            last24Hours: toWindow(last24Hours),
          },
        },
        error: null,
      });
    } catch (error) {
      setState({
        status: 'error',
        data: null,
        error: errorMessage(error, 'Failed to load provider stats.'),
      });
    }
  }, []);
  useEffect(() => {
    const id = setTimeout(() => void load(), 0);
    return () => clearTimeout(id);
  }, [load]);
  const generatedAtIso = state.data?.generatedAt ?? null;
  const generatedAt = useMemo(() => {
    if (!generatedAtIso) return null;
    const date = new Date(generatedAtIso);
    return Number.isNaN(date.getTime()) ? null : date.toLocaleString();
  }, [generatedAtIso]);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-5 md:p-8">
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mosh-kicker text-[10px] text-mosh-faint">Admin</p>
            <h1 className="mosh-display mt-2 text-[32px] text-mosh-fg md:text-[38px]">Provider usage</h1>
            <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-mosh-muted">
              Counts successful generations by provider. &ldquo;As fallback&rdquo; counts runs a provider completed
              after another provider failed on them. Routing lives in Admin → Providers.
            </p>
          </div>
          <Button variant="soft" size="sm" loading={state.status === 'loading'} onClick={() => void load()}>
            <RefreshCw />
            Refresh
          </Button>
        </header>

        {generatedAt ? <p className="mosh-kicker text-[10px] text-mosh-faint">Updated {generatedAt}</p> : null}

        {state.status === 'error' ? (
          <Alert variant="danger">
            <AlertIcon />
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        ) : null}

        {state.status === 'loading' ? (
          <div className="grid gap-4">
            {WINDOW_LABELS.map((window) => (
              <Skeleton key={window.key} calm radius="xl" className="h-40 w-full" />
            ))}
          </div>
        ) : null}

        {state.status === 'ready' ? (
          <div className="grid gap-4">
            {WINDOW_LABELS.map((window) => (
              <WindowCard key={window.key} label={window.label} stats={state.data.windows[window.key]} />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
