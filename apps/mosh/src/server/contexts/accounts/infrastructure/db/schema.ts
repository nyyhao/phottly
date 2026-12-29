import { sql } from 'drizzle-orm';
import { boolean, check, date, index, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { createdAt, optionalTimestamp, ownerUserId, updatedAt } from '@/server/kernel/infrastructure/db/schema';
import {
  AGE_VERIFICATION_METHODS,
  ASPECT_RATIOS,
  AUDIENCE_VALUES,
  CONSENT_DECISIONS,
  CONSENT_KINDS,
  CONSENT_SOURCES,
  DELETION_OUTCOMES,
  RETAINED_CATEGORIES,
} from '../../domain/vocabulary';
export const accountsSchema = pgSchema('accounts');
export const audience = accountsSchema.enum('audience', AUDIENCE_VALUES);
export const consentKind = accountsSchema.enum('consent_kind', CONSENT_KINDS);
export const consentDecision = accountsSchema.enum('consent_decision', CONSENT_DECISIONS);
export const consentSource = accountsSchema.enum('consent_source', CONSENT_SOURCES);
export const ageVerificationMethod = accountsSchema.enum('age_verification_method', AGE_VERIFICATION_METHODS);
export const aspectRatio = accountsSchema.enum('aspect_ratio', ASPECT_RATIOS);
export const deletionOutcome = accountsSchema.enum('deletion_outcome', DELETION_OUTCOMES);
export const retainedCategory = accountsSchema.enum('retained_category', RETAINED_CATEGORIES);
export const profiles = accountsSchema.table('profiles', {
  userId: ownerUserId().primaryKey(),
  audience: audience('audience').notNull().default('unset'),
  audienceSetAt: optionalTimestamp('audience_set_at'),
  onboardedAt: optionalTimestamp('onboarded_at'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
export const consents = accountsSchema.table(
  'consents',
  {
    id: uuid('id').primaryKey(),
    userId: ownerUserId(),
    kind: consentKind('kind').notNull(),
    decision: consentDecision('decision').notNull(),
    version: text('version'),
    providers: text('providers')
      .array()
      .notNull()
      .default(sql`'{}'`),
    dataCategories: text('data_categories')
      .array()
      .notNull()
      .default(sql`'{}'`),
    source: consentSource('source').notNull(),
    decidedAt: timestamp('decided_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [index('consents_user_kind_decided_idx').on(table.userId, table.kind, table.decidedAt.desc())],
);
export const ageVerifications = accountsSchema.table(
  'age_verifications',
  {
    userId: ownerUserId().primaryKey(),
    birthDate: date('birth_date', { mode: 'string' }),
    method: ageVerificationMethod('method').notNull(),
    verifiedAt: timestamp('verified_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'age_verifications_birth_date_sane',
      sql`${table.birthDate} is null or (${table.birthDate} > '1900-01-01' and ${table.birthDate} <= current_date)`,
    ),
  ],
);
export const preferences = accountsSchema.table('preferences', {
  userId: ownerUserId().primaryKey(),
  emailGenerationComplete: boolean('email_generation_complete').notNull().default(true),
  productUpdates: boolean('product_updates').notNull().default(false),
  saveUploadedSelfies: boolean('save_uploaded_selfies').notNull().default(true),
  defaultAspectRatio: aspectRatio('default_aspect_ratio').notNull().default('3:4'),
  haptics: boolean('haptics').notNull().default(true),
  reduceMotion: boolean('reduce_motion').notNull().default(false),
  hideFailedGenerations: boolean('hide_failed_generations').notNull().default(false),
  studioTourSeenAt: optionalTimestamp('studio_tour_seen_at'),
  updatedAt: updatedAt(),
});
export const teaserClaims = accountsSchema.table('teaser_claims', {
  userId: ownerUserId().primaryKey(),
  claimedAt: timestamp('claimed_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  runId: uuid('run_id'),
});
export const deletionRequests = accountsSchema.table(
  'deletion_requests',
  {
    id: uuid('id').primaryKey(),
    subjectUserId: uuid('subject_user_id').notNull(),
    emailHmac: text('email_hmac').notNull(),
    requestedAt: timestamp('requested_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    completedAt: optionalTimestamp('completed_at'),
    outcome: deletionOutcome('outcome').notNull().default('pending'),
    retainedCategories: retainedCategory('retained_categories')
      .array()
      .notNull()
      .default(sql`'{}'`),
    evidenceId: uuid('evidence_id'),
    notes: text('notes'),
  },
  (table) => [
    index('deletion_requests_subject_idx').on(table.subjectUserId),
    index('deletion_requests_outcome_idx').on(table.outcome, table.requestedAt.desc()),
  ],
);
