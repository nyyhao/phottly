'use client';
import { formatDateTime } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Flag, RefreshCw, XCircle } from '@/components/mosh/icons';
import { listAdminReportsResponse, type AdminReportListItemResponse } from '@/contracts/admin';
import { reportResponse } from '@/contracts/moderation';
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
import { IconButton } from '@/components/mosh/icon-button';
import { MediaTile } from '@/components/mosh/media-tile';
import { Segmented } from '@/components/mosh/segmented';
import { FeedbackBanner, LoadingRow, type Feedback } from './panel-kit';
type ReportStatus = 'pending' | 'refunded' | 'rejected';
type StatusFilter = ReportStatus | 'all';
type AssetReport = {
  id: string;
  user_id: string;
  user_email: string | null;
  asset_id: string | null;
  generation_id: string | null;
  asset_type: string;
  mode: string | null;
  reason: string;
  details: string;
  model: string | null;
  slot_title: string | null;
  credits_cost: number | null;
  status: ReportStatus;
  refunded_credits: number | null;
  resolution_note: string | null;
  resolved_at: string | null;
  created_at: string;
  previewUrl: string | null;
};
const STATUS_OPTIONS: {
  value: StatusFilter;
  label: string;
}[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'refunded', label: 'Refunded' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
];
function ReportStatusBadge({ status }: { status: ReportStatus }) {
  if (status === 'pending') {
    return (
      <Badge variant="pink" dot="live">
        Pending
      </Badge>
    );
  }
  if (status === 'refunded') return <Badge>Refunded</Badge>;
  return <Badge variant="danger">Rejected</Badge>;
}
function v1ReportToAssetReport(item: AdminReportListItemResponse): AssetReport {
  return {
    id: item.id,
    user_id: item.reporterUserId,
    user_email: item.reporterEmail,
    asset_id: item.target.assetId,
    generation_id: item.target.runId,
    asset_type: item.assetMediaType ?? 'image',
    mode: item.runMode ? legacyGenerationModeForRunMode(item.runMode) : null,
    reason: item.reason,
    details: item.details,
    model: item.renderModel,
    slot_title: item.slotTitle,
    credits_cost: item.chargedCredits,
    status: item.status === 'upheld' ? 'refunded' : item.status,
    refunded_credits: item.refundCredits,
    resolution_note: item.resolutionNote,
    resolved_at: item.resolvedAt,
    created_at: item.createdAt,
    previewUrl: item.previewUrl,
  };
}
export function ReportsPanel() {
  const [reports, setReports] = useState<AssetReport[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending');
  const [resolvingIds, setResolvingIds] = useState<Set<string>>(new Set());
  const loadReports = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const payload = await apiClient.request({
        method: 'GET',
        path: paths.adminReports(),
        query: {
          ...(statusFilter === 'all'
            ? {}
            : { status: statusFilter === 'refunded' ? ('upheld' as const) : statusFilter }),
          limit: 100,
        },
        response: listAdminReportsResponse,
      });
      const rows = payload.items.map(v1ReportToAssetReport);
      setReports(rows);
      setTotal(rows.length);
    } catch (error) {
      setFeedback({
        type: 'error',
        message: errorMessage(error, 'Failed to load reports.'),
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);
  useEffect(() => {
    void loadReports();
  }, [loadReports]);
  const resolveReport = useCallback(
    async (report: AssetReport, action: 'refund' | 'reject') => {
      setResolvingIds((prev) => new Set(prev).add(report.id));
      setFeedback(null);
      try {
        const payload = await apiClient.request({
          method: 'POST',
          path: paths.adminReportResolution(report.id),
          body:
            action === 'refund'
              ? { outcome: 'upheld' as const, refundCredits: report.credits_cost ?? 0 }
              : { outcome: 'rejected' as const },
          response: reportResponse,
        });
        setFeedback({
          type: 'success',
          message:
            action === 'refund'
              ? `Refunded ${payload.refundCredits ?? report.credits_cost ?? 0} credits.`
              : 'Report rejected.',
        });
        await loadReports();
      } catch (error) {
        setFeedback({
          type: 'error',
          message: errorMessage(error, 'Failed to resolve report.'),
        });
        if (action === 'refund') throw error;
      } finally {
        setResolvingIds((prev) => {
          const next = new Set(prev);
          next.delete(report.id);
          return next;
        });
      }
    },
    [loadReports],
  );
  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Flag className="size-5 text-mosh-muted" />
          <h1 className="mosh-display text-[22px] text-mosh-fg">Asset reports</h1>
          <Badge variant="outline">{total}</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Segmented
            size="sm"
            className="w-auto"
            aria-label="Filter by status"
            options={STATUS_OPTIONS}
            value={statusFilter}
            onValueChange={setStatusFilter}
          />
          <IconButton
            variant="soft"
            size="sm"
            aria-label="Refresh"
            loading={loading}
            onClick={() => void loadReports()}
          >
            <RefreshCw />
          </IconButton>
        </div>
      </div>

      <FeedbackBanner feedback={feedback} />

      {loading && reports.length === 0 ? (
        <LoadingRow label="Loading reports…" className="py-10" />
      ) : reports.length === 0 ? (
        <EmptyState
          variant="dashed"
          size="sm"
          doodle="circle"
          title="No reports"
          description={`No ${statusFilter === 'all' ? '' : `${statusFilter} `}reports.`}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {reports.map((report) => {
            const resolving = resolvingIds.has(report.id);
            return (
              <li
                key={report.id}
                className="flex flex-col gap-3 rounded-mosh-md bg-mosh-raised p-3 ring-1 ring-inset ring-mosh-raised-line sm:flex-row"
              >
                {report.previewUrl ? (
                  <div className="size-28 shrink-0">
                    <MediaTile
                      aspect="1/1"
                      radius="sm"
                      src={report.asset_type !== 'video' ? report.previewUrl : undefined}
                      video={report.asset_type === 'video' ? report.previewUrl : undefined}
                      alt=""
                    />
                  </div>
                ) : (
                  <div className="flex size-28 shrink-0 items-center justify-center rounded-mosh-sm bg-mosh-fg/6 text-center text-[11px] font-semibold text-mosh-faint">
                    No preview
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1.5 text-[13px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <ReportStatusBadge status={report.status} />
                    <span className="font-bold capitalize text-mosh-fg">{report.reason.replace(/-/g, ' ')}</span>
                    <span className="text-mosh-faint">{formatDateTime(report.created_at)}</span>
                  </div>
                  <p className="break-words text-mosh-muted">{report.details}</p>
                  <p className="text-[12px] text-mosh-faint">
                    {report.user_email ?? report.user_id} · {report.mode ?? report.asset_type}
                    {report.model ? ` · ${report.model}` : ''}
                    {report.credits_cost != null ? ` · ${report.credits_cost} cr` : ' · no credit cost recorded'}
                    {report.slot_title ? ` · ${report.slot_title}` : ''}
                  </p>
                  {report.status !== 'pending' ? (
                    <p className="text-[12px] text-mosh-faint">
                      {report.status === 'refunded' ? `Refunded ${report.refunded_credits ?? 0} cr` : 'Rejected'}{' '}
                      {formatDateTime(report.resolved_at)}
                      {report.resolution_note ? ` — ${report.resolution_note}` : ''}
                    </p>
                  ) : null}
                </div>

                {report.status === 'pending' ? (
                  <div className="flex shrink-0 items-start gap-2">
                    <AlertDialog tone="neutral">
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="soft"
                          size="sm"
                          disabled={resolving || !report.credits_cost}
                          title={
                            report.credits_cost
                              ? `Refund ${report.credits_cost} credits`
                              : 'No credit cost recorded'
                          }
                        >
                          <CheckCircle2 />
                          Refund
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogTitle>Refund this report?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Refund {report.credits_cost ?? '?'} credits to {report.user_email ?? report.user_id}?
                        </AlertDialogDescription>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction variant="primary" onConfirm={() => resolveReport(report, 'refund')}>
                            Refund credits
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                    <Button
                      variant="danger"
                      size="sm"
                      loading={resolving}
                      onClick={() => void resolveReport(report, 'reject')}
                    >
                      <XCircle />
                      Reject
                    </Button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
