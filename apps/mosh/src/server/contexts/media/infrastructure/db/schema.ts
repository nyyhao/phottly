import { sql } from 'drizzle-orm';
import { bigint, check, index, integer, pgSchema, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { runs } from '@/server/contexts/generation/infrastructure/db/schema';
import { createdAt, optionalTimestamp, ownerUserId, updatedAt } from '@/server/kernel/infrastructure/db/schema';
import {
  ASSET_MEDIA_TYPES,
  ASSET_ORIGINS,
  ASSET_PURPOSES,
  ASSET_THUMBNAIL_STATUSES,
} from '../../domain/vocabulary';
export const mediaSchema = pgSchema('media');
export const assetMediaType = mediaSchema.enum('media_type', ASSET_MEDIA_TYPES);
export const assetOrigin = mediaSchema.enum('origin', ASSET_ORIGINS);
export const assetPurpose = mediaSchema.enum('purpose', ASSET_PURPOSES);
export const assetThumbnailStatus = mediaSchema.enum('thumbnail_status', ASSET_THUMBNAIL_STATUSES);
export const assets = mediaSchema.table(
  'assets',
  {
    id: uuid('id').primaryKey(),
    userId: ownerUserId(),
    mediaType: assetMediaType('media_type').notNull(),
    origin: assetOrigin('origin').notNull(),
    purpose: assetPurpose('purpose').notNull(),
    sourceRunId: uuid('source_run_id').references((): AnyPgColumn => runs.id, { onDelete: 'set null' }),
    sourceSlotIndex: integer('source_slot_index'),
    derivedFromAssetId: uuid('derived_from_asset_id').references((): AnyPgColumn => assets.id, {
      onDelete: 'set null',
    }),
    objectKey: text('object_key').notNull().unique(),
    contentType: text('content_type').notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }),
    width: integer('width'),
    height: integer('height'),
    durationMs: integer('duration_ms'),
    name: text('name'),
    originalFileName: text('original_file_name'),
    thumbnailStatus: assetThumbnailStatus('thumbnail_status').notNull().default('none'),
    expiresAt: optionalTimestamp('expires_at'),
    archivedAt: optionalTimestamp('archived_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    check(
      'assets_source_slot_requires_run',
      sql`${table.sourceSlotIndex} is null or ${table.sourceRunId} is not null`,
    ),
    uniqueIndex('assets_source_run_slot_idx')
      .on(table.sourceRunId, table.sourceSlotIndex)
      .where(sql`${table.sourceRunId} is not null`),
    index('assets_user_created_idx')
      .on(table.userId, table.createdAt.desc(), table.id.desc())
      .where(sql`${table.archivedAt} is null`),
    index('assets_expires_idx')
      .on(table.expiresAt)
      .where(sql`${table.archivedAt} is null`),
    index('assets_derived_from_idx')
      .on(table.derivedFromAssetId)
      .where(sql`${table.derivedFromAssetId} is not null`),
  ],
);
export const assetLibrary = mediaSchema.view('asset_library', {
  id: uuid('id').notNull(),
  userId: uuid('user_id').notNull(),
  mediaType: assetMediaType('media_type').notNull(),
  origin: assetOrigin('origin').notNull(),
  purpose: assetPurpose('purpose').notNull(),
  sourceRunId: uuid('source_run_id'),
  sourceSlotIndex: integer('source_slot_index'),
  derivedFromAssetId: uuid('derived_from_asset_id'),
  objectKey: text('object_key').notNull(),
  contentType: text('content_type').notNull(),
  sizeBytes: bigint('size_bytes', { mode: 'number' }),
  width: integer('width'),
  height: integer('height'),
  durationMs: integer('duration_ms'),
  name: text('name'),
  originalFileName: text('original_file_name'),
  thumbnailStatus: assetThumbnailStatus('thumbnail_status').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }),
  archivedAt: timestamp('archived_at', { withTimezone: true, mode: 'date' }),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  mode: text('mode'),
  surface: text('surface'),
  subjectPersonaId: uuid('subject_persona_id'),
}).as(sql`
    select
      ${assets.id} as id,
      ${assets.userId} as user_id,
      ${assets.mediaType} as media_type,
      ${assets.origin} as origin,
      ${assets.purpose} as purpose,
      ${assets.sourceRunId} as source_run_id,
      ${assets.sourceSlotIndex} as source_slot_index,
      ${assets.derivedFromAssetId} as derived_from_asset_id,
      ${assets.objectKey} as object_key,
      ${assets.contentType} as content_type,
      ${assets.sizeBytes} as size_bytes,
      ${assets.width} as width,
      ${assets.height} as height,
      ${assets.durationMs} as duration_ms,
      ${assets.name} as name,
      ${assets.originalFileName} as original_file_name,
      ${assets.thumbnailStatus} as thumbnail_status,
      ${assets.expiresAt} as expires_at,
      ${assets.archivedAt} as archived_at,
      ${assets.createdAt} as created_at,
      ${assets.updatedAt} as updated_at,
      run_outputs.mode,
      run_outputs.surface,
      run_outputs.subject_persona_id
    from ${assets}
    left join generation.run_outputs on run_outputs.run_id = ${assets.sourceRunId}
      and run_outputs.slot_index = ${assets.sourceSlotIndex}
    where ${assets.archivedAt} is null
  `);
