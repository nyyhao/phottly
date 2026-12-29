import { eq, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  real,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { personas } from '@/server/contexts/personas/infrastructure/db/schema';
import { assets } from '@/server/contexts/media/infrastructure/db/schema';
import { workflowRuns } from '@/server/contexts/workflows/infrastructure/db/schema';
import {
  createdAt,
  isOneOf,
  optionalTimestamp,
  ownerUserId,
  updatedAt,
} from '@/server/kernel/infrastructure/db/schema';
import { MODEL_KEYS } from '../../domain/models/model-keys';
import { MODE_AVAILABILITIES } from '../../domain/modes/availability';
import { MODE_KEYS } from '../../domain/modes/mode-keys';
import {
  ALLOWANCES,
  FAILURE_CODES,
  PROVIDER_CALL_STAGES,
  PROVIDER_CALL_STATUSES,
  PROVIDERS,
  RUN_ORIGINS,
  RUN_STAGES,
  RUN_STATUSES,
  SLOT_STATUSES,
  SURFACES,
} from '../../domain/vocabulary';
export const generationSchema = pgSchema('generation');
export const runSurface = generationSchema.enum('surface', SURFACES);
export const runOrigin = generationSchema.enum('origin', RUN_ORIGINS);
export const runStatus = generationSchema.enum('run_status', RUN_STATUSES);
export const runStage = generationSchema.enum('stage', RUN_STAGES);
export const runAllowance = generationSchema.enum('allowance', ALLOWANCES);
export const runFailureCode = generationSchema.enum('failure_code', FAILURE_CODES);
export const slotStatus = generationSchema.enum('slot_status', SLOT_STATUSES);
export const providerCallStage = generationSchema.enum('provider_call_stage', PROVIDER_CALL_STAGES);
export const callProvider = generationSchema.enum('provider', PROVIDERS);
export const providerCallStatus = generationSchema.enum('provider_call_status', PROVIDER_CALL_STATUSES);
export const runs = generationSchema.table(
  'runs',
  {
    id: uuid('id').primaryKey(),
    userId: ownerUserId(),
    mode: text('mode').notNull(),
    modeVersion: integer('mode_version').notNull(),
    surface: runSurface('surface').notNull(),
    subjectPersonaId: uuid('subject_persona_id').references((): AnyPgColumn => personas.id, {
      onDelete: 'set null',
    }),
    origin: runOrigin('origin').notNull(),
    clientRequestId: text('client_request_id'),
    input: jsonb('input').notNull(),
    renderModel: text('render_model'),
    status: runStatus('status').notNull(),
    stage: runStage('stage'),
    requestedOutputs: integer('requested_outputs').notNull(),
    deliveredOutputs: integer('delivered_outputs').notNull().default(0),
    chargedCredits: integer('charged_credits').notNull(),
    planningFeeCredits: integer('planning_fee_credits').notNull(),
    perOutputCredits: integer('per_output_credits').notNull(),
    chargeEntryId: uuid('charge_entry_id'),
    refundEntryId: uuid('refund_entry_id'),
    refundedCredits: integer('refunded_credits').notNull().default(0),
    allowance: runAllowance('allowance'),
    isTeaser: boolean('is_teaser').notNull().default(false),
    parentRunId: uuid('parent_run_id').references((): AnyPgColumn => runs.id, { onDelete: 'set null' }),
    parentSlotIndex: integer('parent_slot_index'),
    workflowRunId: uuid('workflow_run_id').references((): AnyPgColumn => workflowRuns.id, {
      onDelete: 'set null',
    }),
    workflowNodeId: text('workflow_node_id'),
    failureCode: runFailureCode('failure_code'),
    failureMessage: text('failure_message'),
    createdAt: createdAt(),
    startedAt: optionalTimestamp('started_at'),
    finishedAt: optionalTimestamp('finished_at'),
    cancelledAt: optionalTimestamp('cancelled_at'),
    deletedAt: optionalTimestamp('deleted_at'),
    updatedAt: updatedAt(),
  },
  (table) => [
    check('runs_mode_known', isOneOf(table.mode, MODE_KEYS)),
    check('runs_render_model_known', isOneOf(table.renderModel, MODEL_KEYS)),
    unique('runs_user_client_request_key').on(table.userId, table.clientRequestId),
    index('runs_user_surface_created_idx').on(
      table.userId,
      table.surface,
      table.createdAt.desc(),
      table.id.desc(),
    ),
    index('runs_user_subject_created_idx')
      .on(table.userId, table.subjectPersonaId, table.createdAt.desc())
      .where(sql`${table.surface} = 'studio'`),
    index('runs_status_created_idx')
      .on(table.status, table.createdAt)
      .where(sql`${table.status} in ('queued', 'running')`),
    index('runs_workflow_run_idx').on(table.workflowRunId),
    index('runs_parent_run_idx').on(table.parentRunId),
  ],
);
export const runSlots = generationSchema.table(
  'run_slots',
  {
    runId: uuid('run_id')
      .notNull()
      .references((): AnyPgColumn => runs.id, { onDelete: 'cascade' }),
    slotIndex: integer('index').notNull(),
    status: slotStatus('status').notNull(),
    title: text('title'),
    plan: jsonb('plan'),
    assetId: uuid('asset_id').references((): AnyPgColumn => assets.id, { onDelete: 'set null' }),
    captionText: text('caption_text'),
    captionX: real('caption_x'),
    captionY: real('caption_y'),
    failureCode: runFailureCode('failure_code'),
    startedAt: optionalTimestamp('started_at'),
    finishedAt: optionalTimestamp('finished_at'),
  },
  (table) => [primaryKey({ columns: [table.runId, table.slotIndex] })],
);
export const providerCalls = generationSchema.table(
  'provider_calls',
  {
    id: uuid('id').primaryKey(),
    runId: uuid('run_id')
      .notNull()
      .references((): AnyPgColumn => runs.id, { onDelete: 'cascade' }),
    slotIndex: integer('slot_index'),
    stage: providerCallStage('stage').notNull(),
    provider: callProvider('provider').notNull(),
    model: text('model').notNull(),
    attempt: integer('attempt').notNull(),
    isFallback: boolean('is_fallback').notNull().default(false),
    providerTaskId: text('provider_task_id'),
    status: providerCallStatus('status').notNull(),
    errorCode: text('error_code'),
    errorDetail: text('error_detail'),
    request: jsonb('request'),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    finishedAt: optionalTimestamp('finished_at'),
  },
  (table) => [
    index('provider_calls_run_idx').on(table.runId),
    index('provider_calls_provider_started_idx').on(table.provider, table.startedAt.desc()),
    index('provider_calls_provider_task_idx').on(table.provider, table.providerTaskId),
  ],
);
export const slideshowDecks = generationSchema.table('slideshow_decks', {
  id: uuid('id').primaryKey(),
  userId: ownerUserId(),
  runId: uuid('run_id').references((): AnyPgColumn => runs.id, { onDelete: 'set null' }),
  personaId: uuid('persona_id').references((): AnyPgColumn => personas.id, { onDelete: 'set null' }),
  niche: text('niche').notNull(),
  lane: text('lane').notNull(),
  deck: jsonb('deck').notNull(),
  seed: jsonb('seed'),
  slideOverrides: jsonb('slide_overrides').notNull().default({}),
  burnedAssetIds: uuid('burned_asset_ids').array(),
  estimatedCredits: integer('estimated_credits'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
export const modeSettings = generationSchema.table(
  'mode_settings',
  {
    mode: text('mode').primaryKey(),
    availability: text('availability').notNull(),
    updatedBy: uuid('updated_by'),
    updatedAt: updatedAt(),
  },
  (table) => [check('mode_settings_availability_known', isOneOf(table.availability, MODE_AVAILABILITIES))],
);
export const providerSettings = generationSchema.table('provider_settings', {
  provider: callProvider('provider').primaryKey(),
  enabled: boolean('enabled').notNull(),
  priority: integer('priority').notNull(),
  updatedBy: uuid('updated_by'),
  updatedAt: updatedAt(),
});
export const runOutputs = generationSchema.view('run_outputs').as((qb) =>
  qb
    .select({
      runId: runSlots.runId,
      slotIndex: sql<number>`${runSlots.slotIndex}`.as('slot_index'),
      assetId: runSlots.assetId,
      userId: runs.userId,
      mode: runs.mode,
      surface: runs.surface,
      subjectPersonaId: runs.subjectPersonaId,
      createdAt: runs.createdAt,
    })
    .from(runSlots)
    .innerJoin(runs, eq(runSlots.runId, runs.id))
    .where(eq(runSlots.status, 'delivered')),
);
