import { and, eq, inArray, sql } from 'drizzle-orm';
import type { PersonaId, UserId } from '@/server/kernel/domain/brand';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import { runs } from './schema';
export function createStudioActivityQuery(
  db: Database,
): (ownerId: UserId, personaIds: readonly PersonaId[]) => Promise<ReadonlyMap<PersonaId, Date>> {
  return async (ownerId, personaIds) => {
    if (personaIds.length === 0) return new Map();
    const rows = await db
      .select({ personaId: runs.subjectPersonaId, latest: sql<string>`max(${runs.createdAt})::text` })
      .from(runs)
      .where(and(eq(runs.userId, ownerId), eq(runs.surface, 'studio'), inArray(runs.subjectPersonaId, personaIds)))
      .groupBy(runs.subjectPersonaId);
    return new Map(
      rows
        .filter(
          (
            row,
          ): row is {
            personaId: string;
            latest: string;
          } => row.personaId !== null,
        )
        .map((row) => [row.personaId as PersonaId, new Date(row.latest)]),
    );
  };
}
