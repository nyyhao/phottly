import type { RunId, UserId } from '@/server/kernel/domain/brand';
export type ModerationBlockOpsEvent = {
  readonly type: 'moderation_block';
  readonly userId: UserId | null;
  readonly source: string;
  readonly category: string;
  readonly severity: string;
  readonly reason: string;
};
export type UploadBlockOpsEvent = {
  readonly type: 'upload_block';
  readonly userId: UserId;
  readonly category: string;
  readonly severity: string;
  readonly reason: string;
};
export type BillingOpsEvent = {
  readonly type: 'billing_event';
  readonly userId: UserId | null;
  readonly kind: string;
  readonly summary: string;
  readonly amount: {
    readonly minorUnits: number;
    readonly currency: string;
  } | null;
};
export type RunFailureOpsEvent = {
  readonly type: 'run_failure';
  readonly runId: RunId;
  readonly userId: UserId | null;
  readonly mode: string;
  readonly reason: string;
};
export type ProviderFallbackStormOpsEvent = {
  readonly type: 'provider_fallback_storm';
  readonly provider: string;
  readonly failureCount: number;
  readonly windowMinutes: number;
  readonly reason: string;
};
export type ModerationReportOpsEvent = {
  readonly type: 'moderation_report';
  readonly reportId: string;
  readonly reporterUserId: UserId;
  readonly reason: string;
};
export type RemovalRequestOpsEvent = {
  readonly type: 'removal_request';
  readonly requestId: string;
  readonly urgent: boolean;
  readonly reason: string;
  readonly relationship: string;
  readonly requesterEmail: string;
  readonly locationCount: number;
  readonly excerpt: string;
};
export type OpsEvent =
  | ModerationBlockOpsEvent
  | UploadBlockOpsEvent
  | BillingOpsEvent
  | RunFailureOpsEvent
  | ProviderFallbackStormOpsEvent
  | ModerationReportOpsEvent
  | RemovalRequestOpsEvent;
export const OPS_EVENT_TYPES = [
  'moderation_block',
  'upload_block',
  'billing_event',
  'run_failure',
  'provider_fallback_storm',
  'moderation_report',
  'removal_request',
] as const satisfies readonly OpsEvent['type'][];
