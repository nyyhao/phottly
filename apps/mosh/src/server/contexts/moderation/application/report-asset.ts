import type { Actor, Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { AssetId, RunId } from '@/server/kernel/domain/brand';
import { createReportTarget, sameReportTarget, type Report } from '../domain/report';
import type { ReportReason } from '../domain/vocabulary';
import { moderationErrors } from './errors';
import type { OpsNotifier, ReportsRepository } from './ports';
export type ReportAssetCommand = {
  readonly actor: Actor;
  readonly runId: RunId | null;
  readonly slotIndex: number | null;
  readonly assetId: AssetId | null;
  readonly reason: ReportReason;
  readonly details: string;
};
export type ReportAssetDeps = {
  readonly uow: UnitOfWork;
  readonly reports: ReportsRepository;
  readonly notifier: OpsNotifier;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeReportAsset =
  (deps: ReportAssetDeps) =>
  async (command: ReportAssetCommand): Promise<Report> => {
    if (command.actor.kind !== 'user') throw moderationErrors.actorNotUser();
    const reporterUserId = command.actor.userId;
    const target = createReportTarget({
      runId: command.runId,
      slotIndex: command.slotIndex,
      assetId: command.assetId,
    });
    const existing = await deps.reports.findByReporterAndTarget(reporterUserId, target);
    if (existing && sameReportTarget(existing.target, target)) return existing;
    const report: Report = {
      id: deps.ids.newId(),
      reporterUserId,
      target,
      reason: command.reason,
      details: command.details,
      status: 'pending',
      refundCredits: null,
      refundEntryId: null,
      resolutionNote: null,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: deps.clock.now(),
    };
    const stored = await deps.uow.run((tx) => deps.reports.insert(tx, report));
    if (stored.id !== report.id) return stored;
    try {
      await deps.notifier.notifyOps({
        type: 'moderation_report',
        reportId: stored.id,
        reporterUserId,
        reason: command.details,
      });
    } catch {}
    return stored;
  };
