import { count, desc, eq, getColumns, sql } from 'drizzle-orm';
import { decodeCursor, encodeCursor, type Page } from '@/server/kernel/application/cursor';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { executorFor, toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { ProfileRecord, ProfileRepository } from '../../application/ports';
import type { Audience } from '../../domain/vocabulary';
import { profiles } from './schema';
export function createProfileRepository(db: Database): ProfileRepository {
  return {
    async ensure(tx: Transaction, userId: UserId) {
      await toDbTransaction(tx).insert(profiles).values({ userId }).onConflictDoNothing();
    },
    async get(userId: UserId, tx?: Transaction) {
      const [row] = await executorFor(db, tx).select().from(profiles).where(eq(profiles.userId, userId));
      return row ? toRecord(row) : null;
    },
    async setAudience(tx: Transaction, userId: UserId, audience: Audience, setAt: Date) {
      await toDbTransaction(tx)
        .insert(profiles)
        .values({ userId, audience, audienceSetAt: setAt })
        .onConflictDoUpdate({ target: profiles.userId, set: { audience, audienceSetAt: setAt } });
    },
    async setOnboardedAt(tx: Transaction, userId: UserId, onboardedAt: Date) {
      await toDbTransaction(tx)
        .insert(profiles)
        .values({ userId, onboardedAt })
        .onConflictDoUpdate({ target: profiles.userId, set: { onboardedAt } });
    },
    async list(filter): Promise<Page<ProfileRecord>> {
      const after = filter.cursor === undefined ? undefined : decodeCursor(filter.cursor);
      type Row = ProfileRow & {
        createdAtText: string;
      };
      const rows: Row[] = await db
        .select({ ...getColumns(profiles), createdAtText: sql<string>`${profiles.createdAt}::text` })
        .from(profiles)
        .where(
          after === undefined
            ? undefined
            : sql`(${profiles.createdAt}, ${profiles.userId}) < (${after.createdAt}::timestamptz, ${after.id}::uuid)`,
        )
        .orderBy(desc(profiles.createdAt), desc(profiles.userId))
        .limit(filter.limit + 1);
      const pageRows = rows.slice(0, filter.limit);
      const last = pageRows.at(-1);
      return {
        items: pageRows.map(toRecord),
        nextCursor:
          rows.length > filter.limit && last
            ? encodeCursor({ createdAt: last.createdAtText, id: last.userId })
            : null,
      };
    },
    async count() {
      const [row] = await db.select({ count: count() }).from(profiles);
      return row?.count ?? 0;
    },
  };
}
type ProfileRow = typeof profiles.$inferSelect;
function toRecord(row: ProfileRow): ProfileRecord {
  return {
    userId: row.userId as UserId,
    audience: row.audience,
    audienceSetAt: row.audienceSetAt,
    onboardedAt: row.onboardedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
