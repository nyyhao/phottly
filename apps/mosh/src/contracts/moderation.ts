import { z } from 'zod';
import { isoDateTime, pageOf, uuidParam } from './common';
export const reportReason = z.enum(['bad-anatomy', 'nonsense', 'wrong-result', 'artifacts', 'unsafe', 'other']);
export const reportStatus = z.enum(['pending', 'upheld', 'rejected']);
export const suspensionKind = z.enum(['temporary', 'permanent']);
export const removalReason = z.enum([
  'intimate_imagery',
  'impersonation',
  'minor',
  'copyright',
  'privacy',
  'other',
]);
export const removalRelationship = z.enum([
  'self',
  'representative',
  'parent_or_guardian',
  'rights_holder',
  'other',
]);
export const reportResponse = z.object({
  id: z.string(),
  reporterUserId: uuidParam,
  target: z.object({
    runId: uuidParam.nullable(),
    slotIndex: z.number().int().nullable(),
    assetId: uuidParam.nullable(),
  }),
  reason: reportReason,
  details: z.string(),
  status: reportStatus,
  refundCredits: z.number().int().nullable(),
  refundEntryId: z.string().nullable(),
  resolutionNote: z.string().nullable(),
  resolvedBy: uuidParam.nullable(),
  resolvedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
});
export type ReportResponse = z.infer<typeof reportResponse>;
export const suspensionResponse = z.object({
  id: z.string(),
  userId: uuidParam,
  kind: suspensionKind,
  reason: z.string(),
  promptExcerpt: z.string().nullable(),
  startsAt: isoDateTime,
  endsAt: isoDateTime.nullable(),
  liftedAt: isoDateTime.nullable(),
  liftedBy: uuidParam.nullable(),
  createdBy: uuidParam.nullable(),
  createdAt: isoDateTime,
});
export type SuspensionResponse = z.infer<typeof suspensionResponse>;
export const createReportBody = z.object({
  runId: uuidParam.nullable().default(null),
  slotIndex: z.number().int().nonnegative().nullable().default(null),
  assetId: uuidParam.nullable().default(null),
  reason: reportReason,
  details: z.string().trim().min(1).max(2000),
});
export type CreateReportBody = z.infer<typeof createReportBody>;
export const listReportsQuery = z.object({
  status: reportStatus.optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
export const listReportsResponse = pageOf(reportResponse);
export const resolveReportBody = z.object({
  outcome: z.enum(['upheld', 'rejected']),
  refundCredits: z.number().int().positive().optional(),
  resolutionNote: z.string().trim().max(1000).nullable().optional(),
});
export const createSuspensionBody = z.object({
  kind: suspensionKind,
  reason: z.string().trim().min(1).max(1000),
  promptExcerpt: z.string().trim().max(2000).nullable().optional(),
  days: z.number().int().positive().max(3650).optional(),
});
export const liftSuspensionBody = z.object({ reason: z.string().trim().max(1000).optional() });
export const createRemovalRequestBody = z.object({
  reason: removalReason,
  relationship: removalRelationship,
  requesterName: z.string().trim().min(1).max(200),
  requesterEmail: z.email().max(320),
  contentLocations: z.array(z.string().trim().min(1).max(2000)).max(20).default([]),
  description: z.string().trim().min(20).max(5000),
  accountHint: z.string().trim().max(320).nullable().default(null),
  signature: z.string().trim().min(1).max(200),
  goodFaith: z.literal(true),
  accurate: z.literal(true),
  turnstileToken: z.string().min(1).max(4096),
});
export type CreateRemovalRequestBody = z.input<typeof createRemovalRequestBody>;
export const createRemovalRequestResponse = z.object({ id: z.string() });
export type CreateRemovalRequestResponse = z.infer<typeof createRemovalRequestResponse>;
