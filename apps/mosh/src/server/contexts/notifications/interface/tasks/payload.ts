import { z } from 'zod';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
const userId = z.uuid().transform((id) => id as UserId);
const runId = z.uuid().transform((id) => id as RunId);
const assetId = z.uuid().transform((id) => id as AssetId);
const opsEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('moderation_block'),
    userId: userId.nullable(),
    source: z.string(),
    category: z.string(),
    severity: z.string(),
    reason: z.string(),
  }),
  z.object({
    type: z.literal('upload_block'),
    userId,
    category: z.string(),
    severity: z.string(),
    reason: z.string(),
  }),
  z.object({
    type: z.literal('billing_event'),
    userId: userId.nullable(),
    kind: z.string(),
    summary: z.string(),
    amount: z.object({ minorUnits: z.number().int(), currency: z.string() }).nullable(),
  }),
  z.object({
    type: z.literal('run_failure'),
    runId,
    userId: userId.nullable(),
    mode: z.string(),
    reason: z.string(),
  }),
  z.object({
    type: z.literal('provider_fallback_storm'),
    provider: z.string(),
    failureCount: z.number().int().nonnegative(),
    windowMinutes: z.number().int().positive(),
    reason: z.string(),
  }),
  z.object({
    type: z.literal('moderation_report'),
    reportId: z.string(),
    reporterUserId: userId,
    reason: z.string(),
  }),
  z.object({
    type: z.literal('removal_request'),
    requestId: z.string(),
    urgent: z.boolean(),
    reason: z.string(),
    relationship: z.string(),
    requesterEmail: z.string(),
    locationCount: z.number().int().nonnegative(),
    excerpt: z.string(),
  }),
]);
const pushEventSchema = z.object({
  type: z.literal('run_finished'),
  runId,
  outcome: z.enum(['completed', 'failed']),
  firstAssetId: assetId.nullable(),
});
export const sendPushPayloadSchema = z.object({
  notificationId: z.string(),
  userId,
  event: pushEventSchema,
});
export const sendOpsEventPayloadSchema = z.object({
  notificationId: z.string(),
  event: opsEventSchema,
});
