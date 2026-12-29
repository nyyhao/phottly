import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, optionalTimestamp, ownerUserId } from '@/server/kernel/infrastructure/db/schema';
import {
  HOLD_BASES,
  IDENTITY_KINDS,
  MODERATION_ACTIONS,
  MODERATION_CATEGORIES,
  MODERATION_SEVERITIES,
  MODERATION_SOURCES,
  REMOVAL_REASONS,
  REMOVAL_RELATIONSHIPS,
  REMOVAL_REQUEST_STATUSES,
  REPORT_REASONS,
  REPORT_STATUSES,
  SUSPENSION_KINDS,
} from '../../domain/vocabulary';
export const moderationSchema = pgSchema('moderation');
export const eventSource = moderationSchema.enum('source', MODERATION_SOURCES);
export const eventCategory = moderationSchema.enum('category', MODERATION_CATEGORIES);
export const severity = moderationSchema.enum('severity', MODERATION_SEVERITIES);
export const eventAction = moderationSchema.enum('action', MODERATION_ACTIONS);
export const suspensionKind = moderationSchema.enum('suspension_kind', SUSPENSION_KINDS);
export const identityKind = moderationSchema.enum('identity_kind', IDENTITY_KINDS);
export const holdBasis = moderationSchema.enum('hold_basis', HOLD_BASES);
export const reportReason = moderationSchema.enum('reason', REPORT_REASONS);
export const reportStatus = moderationSchema.enum('status', REPORT_STATUSES);
export const events = moderationSchema.table(
  'events',
  {
    id: uuid('id').primaryKey(),
    subjectUserId: uuid('subject_user_id'),
    source: eventSource('source').notNull(),
    category: eventCategory('category').notNull(),
    severity: severity('severity').notNull(),
    action: eventAction('action').notNull(),
    reason: text('reason').notNull(),
    matchedTerms: text('matched_terms').array(),
    promptExcerpt: text('prompt_excerpt'),
    runId: uuid('run_id'),
    detail: jsonb('detail'),
    notifiedAt: optionalTimestamp('notified_at'),
    createdAt: createdAt(),
  },
  (table) => [
    index('events_subject_created_idx').on(table.subjectUserId, table.createdAt.desc()),
    index('events_created_idx').on(table.createdAt.desc()),
  ],
);
export const suspensions = moderationSchema.table(
  'suspensions',
  {
    id: uuid('id').primaryKey(),
    userId: ownerUserId(),
    kind: suspensionKind('kind').notNull(),
    reason: text('reason').notNull(),
    promptExcerpt: text('prompt_excerpt'),
    startsAt: timestamp('starts_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    endsAt: optionalTimestamp('ends_at'),
    liftedAt: optionalTimestamp('lifted_at'),
    liftedBy: uuid('lifted_by'),
    createdBy: uuid('created_by'),
    createdAt: createdAt(),
  },
  (table) => [
    index('suspensions_user_active_idx')
      .on(table.userId, table.startsAt.desc())
      .where(sql`${table.liftedAt} is null`),
  ],
);
export const evidence = moderationSchema.table(
  'evidence',
  {
    id: uuid('id').primaryKey(),
    subjectUserId: uuid('subject_user_id').notNull(),
    emailHmac: text('email_hmac').notNull(),
    email: text('email'),
    severity: text('severity').notNull(),
    reason: text('reason').notNull(),
    category: text('category').notNull(),
    promptExcerpt: text('prompt_excerpt'),
    matchedTerms: text('matched_terms').array(),
    evidence: jsonb('evidence').notNull().default({}),
    holdBasis: holdBasis('hold_basis').notNull(),
    holdExpiresAt: timestamp('hold_expires_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .default(sql`(now() + interval '365 days')`),
    reviewDueAt: timestamp('review_due_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .default(sql`(now() + interval '90 days')`),
    releasedAt: optionalTimestamp('released_at'),
    releasedBy: uuid('released_by'),
    releaseNote: text('release_note'),
    capturedAt: timestamp('captured_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    capturedReason: text('captured_reason').notNull().default('account_deletion'),
  },
  (table) => [
    check(
      'evidence_hold_window',
      sql`${table.holdExpiresAt} > ${table.capturedAt} and ${table.reviewDueAt} <= ${table.holdExpiresAt}`,
    ),
    index('evidence_subject_idx').on(table.subjectUserId),
    index('evidence_email_hmac_idx').on(table.emailHmac),
    index('evidence_open_hold_idx')
      .on(table.holdExpiresAt)
      .where(sql`${table.releasedAt} is null`),
    index('evidence_review_due_idx')
      .on(table.reviewDueAt)
      .where(sql`${table.releasedAt} is null`),
  ],
);
export const blockedIdentities = moderationSchema.table(
  'blocked_identities',
  {
    id: uuid('id').primaryKey(),
    kind: identityKind('kind').notNull(),
    identityHmac: text('identity_hmac').notNull(),
    reason: text('reason').notNull(),
    severity: severity('severity').notNull(),
    permanent: boolean('permanent').notNull().default(false),
    expiresAt: optionalTimestamp('expires_at'),
    originUserId: uuid('origin_user_id'),
    evidenceId: uuid('evidence_id').references(() => evidence.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    liftedAt: optionalTimestamp('lifted_at'),
    liftedBy: uuid('lifted_by'),
  },
  (table) => [
    check('blocked_identities_expiry', sql`${table.permanent} or ${table.expiresAt} is not null`),
    unique('blocked_identities_kind_identity_hmac_key').on(table.kind, table.identityHmac),
    index('blocked_identities_active_lookup_idx')
      .on(table.kind, table.identityHmac)
      .where(sql`${table.liftedAt} is null`),
  ],
);
export const reports = moderationSchema.table(
  'reports',
  {
    id: uuid('id').primaryKey(),
    reporterUserId: ownerUserId('reporter_user_id'),
    runId: uuid('run_id'),
    slotIndex: integer('slot_index'),
    assetId: uuid('asset_id'),
    reason: reportReason('reason').notNull(),
    details: text('details').notNull(),
    status: reportStatus('status').notNull().default('pending'),
    refundCredits: integer('refund_credits'),
    refundEntryId: uuid('refund_entry_id'),
    resolutionNote: text('resolution_note'),
    resolvedBy: uuid('resolved_by'),
    resolvedAt: optionalTimestamp('resolved_at'),
    createdAt: createdAt(),
  },
  (table) => [
    index('reports_status_created_idx').on(table.status, table.createdAt.desc()),
    index('reports_reporter_idx').on(table.reporterUserId),
    uniqueIndex('reports_reporter_asset_target_key')
      .on(table.reporterUserId, table.assetId)
      .where(sql`${table.assetId} is not null`),
    uniqueIndex('reports_reporter_run_target_key')
      .on(table.reporterUserId, table.runId, sql`coalesce(${table.slotIndex}, -1)`)
      .where(sql`${table.assetId} is null`),
  ],
);
export const removalReason = moderationSchema.enum('removal_reason', REMOVAL_REASONS);
export const removalRelationship = moderationSchema.enum('removal_relationship', REMOVAL_RELATIONSHIPS);
export const removalRequestStatus = moderationSchema.enum('removal_request_status', REMOVAL_REQUEST_STATUSES);
export const removalRequests = moderationSchema.table(
  'removal_requests',
  {
    id: uuid('id').primaryKey(),
    reason: removalReason('reason').notNull(),
    relationship: removalRelationship('relationship').notNull(),
    requesterName: text('requester_name').notNull(),
    requesterEmail: text('requester_email').notNull(),
    contentLocations: text('content_locations')
      .array()
      .notNull()
      .default(sql`'{}'`),
    description: text('description').notNull(),
    accountHint: text('account_hint'),
    signature: text('signature').notNull(),
    status: removalRequestStatus('status').notNull().default('open'),
    createdAt: createdAt(),
  },
  (table) => [index('removal_requests_status_created_idx').on(table.status, table.createdAt.desc())],
);
