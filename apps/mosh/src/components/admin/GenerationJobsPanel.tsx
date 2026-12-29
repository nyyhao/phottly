'use client';
import { formatDateTime } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Ban, RefreshCw, Shield } from '@/components/mosh/icons';
import type { AdminQueueJobView } from './types';
import { listAdminRunsResponse, type AdminRunListItemResponse } from '@/contracts/admin';
import { apiClient, paths } from '@/features/api';
import { legacyGenerationModeForRunMode } from '@/components/studio/studio.utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/mosh/alert-dialog';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { EmptyState } from '@/components/mosh/empty-state';
import { Segmented } from '@/components/mosh/segmented';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/mosh/table';
import { FeedbackBanner, JobStatusBadge, LoadingRow, type Feedback } from './panel-kit';
type StatusFilter = 'all' | 'pending' | 'processing';
const STATUS_OPTIONS: {
  value: StatusFilter;
  label: string;
}[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'processing', label: 'Processing' },
];
function truncatePrompt(value: string, max = 120) {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1)}…`;
}
const QUEUE_STATUS: Record<AdminRunListItemResponse['status'], AdminQueueJobView['status']> = {
  queued: 'pending',
  running: 'processing',
  completed: 'processing',
  failed: 'processing',
  cancelled: 'processing',
};
function toQueueJobView(entry: AdminRunListItemResponse): AdminQueueJobView {
  const generationMode = legacyGenerationModeForRunMode(entry.mode);
  return {
    id: entry.id,
    userId: entry.ownerId,
    userEmail: entry.ownerEmail,
    status: QUEUE_STATUS[entry.status] ?? 'pending',
    model: entry.model ?? generationMode,
    prompt: entry.prompt ?? '',
    creditsCost: entry.chargedCredits,
    numOutputs: entry.requestedOutputs,
    generationMode,
    progress: entry.stage,
    createdAt: entry.createdAt,
    startedAt: entry.startedAt,
  };
}
async function fetchV1Queue(status: StatusFilter) {
  const statuses =
    status === 'all'
      ? (['queued', 'running'] as const)
      : status === 'pending'
        ? (['queued'] as const)
        : (['running'] as const);
  const pages = await Promise.all(
    statuses.map(async (status) => {
      const page = (cursor?: string) =>
        apiClient.request({
          method: 'GET',
          path: paths.adminRuns(),
          query: { status, limit: 100, ...(cursor ? { cursor } : {}) },
          response: listAdminRunsResponse,
        });
      const first = await page();
      if (!first.nextCursor) return first;
      const next = await page(first.nextCursor);
      const unique = new Map([...first.items, ...next.items].map((run) => [run.id, run]));
      return { ...first, items: Array.from(unique.values()) };
    }),
  );
  const jobs = pages
    .flatMap((page) => page.items.map(toQueueJobView))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(0, 200);
  return { jobs, total: pages.reduce((sum, page) => sum + page.total, 0) };
}
export function GenerationJobsPanel() {
  const [jobs, setJobs] = useState<AdminQueueJobView[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const loadJobs = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const result = await fetchV1Queue(statusFilter);
      setJobs(result.jobs);
      setTotal(result.total);
    } catch (error) {
      setFeedback({
        type: 'error',
        message: errorMessage(error, 'Failed to load generation queue.'),
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);
  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);
  const pendingCount = useMemo(() => jobs.filter((job) => job.status === 'pending').length, [jobs]);
  const processingCount = useMemo(() => jobs.filter((job) => job.status === 'processing').length, [jobs]);
  const handleCancel = async (generationId: string) => {
    setFeedback(null);
    try {
      await apiClient.request({ method: 'POST', path: paths.adminRunCancellation(generationId) });
      setJobs((prev) => prev.filter((job) => job.id !== generationId));
      setTotal((prev) => Math.max(0, prev - 1));
      setFeedback({ type: 'success', message: `Cancelled generation ${generationId.slice(0, 8)}…` });
    } catch (error) {
      setFeedback({
        type: 'error',
        message: errorMessage(error, 'Failed to cancel generation.'),
      });
      throw error;
    }
  };
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-mosh-muted">
            <Shield className="size-5" />
            <h1 className="mosh-display text-[28px] text-mosh-fg">Generation queue</h1>
          </div>
          <p className="max-w-2xl text-[13.5px] leading-relaxed text-mosh-muted">
            Cancel pending or processing AI jobs. This marks the job failed, refunds credits when applicable, and
            removes pending photoshoots, videoshoots, assets, and temp outputs tied to the generation.
          </p>
        </div>
        <Button variant="soft" size="sm" onClick={() => void loadJobs()} loading={loading}>
          <RefreshCw />
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Badge variant="outline" size="md">
          {total} active job{total === 1 ? '' : 's'}
          {jobs.length < total ? ` · showing ${jobs.length}` : ''}
        </Badge>
        <Badge variant="soft" size="md">
          {pendingCount} pending
        </Badge>
        <Badge
          variant={processingCount > 0 ? 'pink' : 'soft'}
          size="md"
          dot={processingCount > 0 ? 'live' : undefined}
        >
          {processingCount} processing
        </Badge>
        <Segmented
          className="ml-auto w-auto"
          size="sm"
          aria-label="Filter by status"
          options={STATUS_OPTIONS}
          value={statusFilter}
          onValueChange={setStatusFilter}
        />
      </div>

      <FeedbackBanner feedback={feedback} />

      {loading ? (
        <LoadingRow label="Loading queue…" className="py-20" />
      ) : jobs.length === 0 ? (
        <EmptyState
          variant="dashed"
          size="sm"
          doodle="circle"
          title="Queue is empty"
          description="No pending or processing generations right now."
        />
      ) : (
        <Table variant="boxed">
          <TableHeader>
            <TableRow>
              <TableHead>Status</TableHead>
              <TableHead>User</TableHead>
              <TableHead>Model</TableHead>
              <TableHead>Prompt</TableHead>
              <TableHead align="end">Credits</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {jobs.map((job) => (
              <TableRow key={job.id}>
                <TableCell className="align-top">
                  <JobStatusBadge status={job.status} />
                  {job.generationMode ? (
                    <p className="mt-2 text-[11px] text-mosh-faint">{job.generationMode}</p>
                  ) : null}
                </TableCell>
                <TableCell className="align-top">
                  <p className="max-w-[180px] truncate font-semibold text-mosh-fg">{job.userEmail ?? 'unknown'}</p>
                  <p className="mt-1 font-mono text-[10px] text-mosh-faint">{job.userId}</p>
                </TableCell>
                <TableCell className="align-top">
                  <p className="text-mosh-fg">{job.model}</p>
                </TableCell>
                <TableCell className="max-w-md align-top">
                  <p className="whitespace-pre-wrap break-words text-mosh-fg">{truncatePrompt(job.prompt)}</p>
                  <p className="mt-2 font-mono text-[10px] text-mosh-faint">{job.id}</p>
                </TableCell>
                <TableCell align="end" className="align-top">
                  <p className="font-semibold tabular-nums text-mosh-fg">{job.creditsCost}</p>
                  <p className="mt-1 text-[11px] text-mosh-faint">
                    {job.numOutputs} output{job.numOutputs === 1 ? '' : 's'}
                  </p>
                </TableCell>
                <TableCell className="align-top text-[12px] text-mosh-muted">
                  <p>{formatDateTime(job.createdAt)}</p>
                  {job.startedAt ? <p className="mt-1">Started {formatDateTime(job.startedAt)}</p> : null}
                </TableCell>
                <TableCell className="align-top">
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="danger" size="sm">
                        <Ban />
                        Cancel
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent icon={<Ban />}>
                      <AlertDialogTitle>Cancel this generation?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Marks the job failed, refunds credits when applicable, and removes pending photoshoots,
                        videoshoots, assets, and temp outputs tied to it.
                      </AlertDialogDescription>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Back</AlertDialogCancel>
                        <AlertDialogAction onConfirm={() => handleCancel(job.id)}>
                          Cancel generation
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
