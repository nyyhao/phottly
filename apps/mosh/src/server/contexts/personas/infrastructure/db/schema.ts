import { sql } from 'drizzle-orm';
import { check, integer, pgSchema, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { assets } from '@/server/contexts/media/infrastructure/db/schema';
import { createdAt, optionalTimestamp, ownerUserId, updatedAt } from '@/server/kernel/infrastructure/db/schema';
import { PERSONA_ANGLE_SLOTS, PERSONA_IMAGE_ROLES, PERSONA_ORIGINS } from '../../domain/vocabulary';
export const personasSchema = pgSchema('personas');
export const personaOrigin = personasSchema.enum('origin', PERSONA_ORIGINS);
export const personaImageRole = personasSchema.enum('role', PERSONA_IMAGE_ROLES);
export const personaImageAngleSlot = personasSchema.enum('angle_slot', PERSONA_ANGLE_SLOTS);
export const personas = personasSchema.table('personas', {
  id: uuid('id').primaryKey(),
  userId: ownerUserId(),
  name: text('name'),
  anchorAssetId: uuid('anchor_asset_id')
    .notNull()
    .references((): AnyPgColumn => assets.id, { onDelete: 'restrict' }),
  thumbnailAssetId: uuid('thumbnail_asset_id').references((): AnyPgColumn => assets.id, { onDelete: 'set null' }),
  origin: personaOrigin('origin').notNull(),
  archivedAt: optionalTimestamp('archived_at'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
export const personaImages = personasSchema.table(
  'images',
  {
    id: uuid('id').primaryKey(),
    personaId: uuid('persona_id')
      .notNull()
      .references((): AnyPgColumn => personas.id, { onDelete: 'cascade' }),
    assetId: uuid('asset_id')
      .notNull()
      .references((): AnyPgColumn => assets.id, { onDelete: 'restrict' }),
    role: personaImageRole('role').notNull(),
    angleSlot: personaImageAngleSlot('angle_slot'),
    position: integer('position').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    check('images_angle_role_match', sql`(${table.role} = 'angle') = (${table.angleSlot} is not null)`),
    uniqueIndex('images_persona_angle_slot_idx')
      .on(table.personaId, table.angleSlot)
      .where(sql`${table.angleSlot} is not null`),
  ],
);
