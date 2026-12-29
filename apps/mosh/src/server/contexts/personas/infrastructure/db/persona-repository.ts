import { and, desc, eq, getColumns, inArray, isNull, sql } from 'drizzle-orm';
import { decodeCursor, encodeCursor, type Page } from '@/server/kernel/application/cursor';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { PersonaRepository } from '../../application/ports';
import type { Persona } from '../../domain/persona';
import type { PersonaOrigin } from '../../domain/vocabulary';
import { personas } from './schema';
export function createPersonaRepository(db: Database): PersonaRepository {
  return {
    async insert(tx, persona) {
      await toDbTransaction(tx).insert(personas).values(personaRow(persona));
    },
    async findById(id: PersonaId) {
      const [row] = await db.select().from(personas).where(eq(personas.id, id));
      return row ? toPersona(row) : null;
    },
    async findManyOwnedById(ownerId: UserId, ids: readonly PersonaId[]) {
      if (ids.length === 0) return [];
      const rows = await db
        .select()
        .from(personas)
        .where(and(eq(personas.userId, ownerId), inArray(personas.id, ids)));
      return rows.map(toPersona);
    },
    async save(tx, persona) {
      const executor = toDbTransaction(tx);
      const { id: _id, userId: _userId, createdAt: _createdAt, ...changes } = personaRow(persona);
      await executor.update(personas).set(changes).where(eq(personas.id, persona.id));
    },
    async list(ownerId: UserId, filter) {
      const after = filter.cursor === undefined ? undefined : decodeCursor(filter.cursor);
      type Row = PersonaRow & {
        createdAtText: string;
      };
      const rows: Row[] = await db
        .select({ ...getColumns(personas), createdAtText: sql<string>`${personas.createdAt}::text` })
        .from(personas)
        .where(
          and(
            eq(personas.userId, ownerId),
            isNull(personas.archivedAt),
            after === undefined
              ? undefined
              : sql`(${personas.createdAt}, ${personas.id}) < (${after.createdAt}::timestamptz, ${after.id}::uuid)`,
          ),
        )
        .orderBy(desc(personas.createdAt), desc(personas.id))
        .limit(filter.limit + 1);
      const pageRows = rows.slice(0, filter.limit);
      const last = pageRows.at(-1);
      return {
        items: pageRows.map(toPersona),
        nextCursor:
          rows.length > filter.limit && last ? encodeCursor({ createdAt: last.createdAtText, id: last.id }) : null,
      } satisfies Page<Persona>;
    },
  };
}
type PersonaRow = typeof personas.$inferSelect;
function toPersona(row: PersonaRow): Persona {
  return {
    id: row.id as PersonaId,
    ownerId: row.userId as UserId,
    name: row.name,
    anchorAssetId: row.anchorAssetId as AssetId,
    thumbnailAssetId: row.thumbnailAssetId as AssetId | null,
    origin: row.origin as PersonaOrigin,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
  };
}
function personaRow(persona: Persona): typeof personas.$inferInsert {
  return {
    id: persona.id,
    userId: persona.ownerId,
    name: persona.name,
    anchorAssetId: persona.anchorAssetId,
    thumbnailAssetId: persona.thumbnailAssetId,
    origin: persona.origin,
    archivedAt: persona.archivedAt,
    createdAt: persona.createdAt,
  };
}
