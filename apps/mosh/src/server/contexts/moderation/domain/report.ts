import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import { moderationDomainErrors } from './errors';
import type { ReportReason, ReportStatus } from './vocabulary';
export type ReportTarget = {
  readonly runId: RunId | null;
  readonly slotIndex: number | null;
  readonly assetId: AssetId | null;
};
export function createReportTarget(input: ReportTarget): ReportTarget {
  if (input.runId === null && input.assetId === null) {
    throw moderationDomainErrors.invalidReportTarget();
  }
  if (input.slotIndex !== null && input.runId === null) {
    throw moderationDomainErrors.invalidReportTarget();
  }
  return input;
}
export function sameReportTarget(a: ReportTarget, b: ReportTarget): boolean {
  return a.runId === b.runId && a.slotIndex === b.slotIndex && a.assetId === b.assetId;
}
export type Report = {
  readonly id: string;
  readonly reporterUserId: UserId;
  readonly target: ReportTarget;
  readonly reason: ReportReason;
  readonly details: string;
  readonly status: ReportStatus;
  readonly refundCredits: number | null;
  readonly refundEntryId: string | null;
  readonly resolutionNote: string | null;
  readonly resolvedBy: UserId | null;
  readonly resolvedAt: Date | null;
  readonly createdAt: Date;
};
