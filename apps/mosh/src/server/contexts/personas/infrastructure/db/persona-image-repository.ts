import { eq } from 'drizzle-orm';
import type { AssetId, PersonaId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import { personasErrors } from '../../application/errors';
import type { PersonaImageRepository } from '../../application/ports';
import type { PersonaImage } from '../../domain/persona-image';
import type { PersonaAngleSlot, PersonaImageRole } from '../../domain/vocabulary';
import { personaImages } from './schema';
export function createPersonaImageRepository(db: Database): PersonaImageRepository {
  return {
    async insert(tx, image) {
      try {
        await toDbTransaction(tx).insert(personaImages).values(imageRow(image));
      } catch (error) {
        if (isUniqueViolation(error, 'images_persona_angle_slot_idx'))
          throw personasErrors.angleSlotFilled(image.angleSlot!);
        throw error;
      }
    },
    async findByPersonaId(personaId: PersonaId) {
      const rows = await db.select().from(personaImages).where(eq(personaImages.personaId, personaId));
      return rows.map(toPersonaImage);
    },
    async findById(id: string) {
      const [row] = await db.select().from(personaImages).where(eq(personaImages.id, id));
      return row ? toPersonaImage(row) : null;
    },
    async delete(tx, id: string) {
      await toDbTransaction(tx).delete(personaImages).where(eq(personaImages.id, id));
    },
  };
}
type PersonaImageRow = typeof personaImages.$inferSelect;
function toPersonaImage(row: PersonaImageRow): PersonaImage {
  return {
    id: row.id,
    personaId: row.personaId as PersonaId,
    assetId: row.assetId as AssetId,
    role: row.role as PersonaImageRole,
    angleSlot: row.angleSlot as PersonaAngleSlot | null,
    position: row.position,
    createdAt: row.createdAt,
  };
}
function imageRow(image: PersonaImage): typeof personaImages.$inferInsert {
  return {
    id: image.id,
    personaId: image.personaId,
    assetId: image.assetId,
    role: image.role,
    angleSlot: image.angleSlot,
    position: image.position,
    createdAt: image.createdAt,
  };
}
function isUniqueViolation(error: unknown, constraint: string): boolean {
  const cause = error instanceof Error && error.cause !== undefined ? error.cause : error;
  return (
    typeof cause === 'object' &&
    cause !== null &&
    'code' in cause &&
    cause.code === '23505' &&
    'constraint' in cause &&
    cause.constraint === constraint
  );
}
