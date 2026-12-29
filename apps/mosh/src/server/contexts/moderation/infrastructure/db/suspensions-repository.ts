import { and, desc, eq, gt, isNull, or } from 'drizzle-orm';
import type { UserId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { Suspension } from '../../domain/suspension';
import type { SuspensionsRepository } from '../../application/ports';
import { suspensions } from './schema';
type SuspensionRow = typeof suspensions.$inferSelect;
function toSuspension(row: SuspensionRow): Suspension {
  return {
    id: row.id,
    userId: row.userId as UserId,
    kind: row.kind,
    reason: row.reason,
    promptExcerpt: row.promptExcerpt,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    liftedAt: row.liftedAt,
    liftedBy: row.liftedBy as UserId | null,
    createdBy: row.createdBy as UserId | null,
    createdAt: row.createdAt,
  };
}
export function createSuspensionsRepository(db: Database): SuspensionsRepository {
  return {
    async insert(tx, suspension) {
      const executor = toDbTransaction(tx);
      await executor.insert(suspensions).values({
        id: suspension.id,
        userId: suspension.userId,
        kind: suspension.kind,
        reason: suspension.reason,
        promptExcerpt: suspension.promptExcerpt,
        startsAt: suspension.startsAt,
        endsAt: suspension.endsAt,
        liftedAt: suspension.liftedAt,
        liftedBy: suspension.liftedBy,
        createdBy: suspension.createdBy,
        createdAt: suspension.createdAt,
      });
    },
    async historyForUser(userId) {
      const rows = await db
        .select()
        .from(suspensions)
        .where(eq(suspensions.userId, userId))
        .orderBy(desc(suspensions.createdAt));
      return rows.map(toSuspension);
    },
    async findActive(userId, now) {
      const [row] = await db
        .select()
        .from(suspensions)
        .where(
          and(
            eq(suspensions.userId, userId),
            isNull(suspensions.liftedAt),
            or(isNull(suspensions.endsAt), gt(suspensions.endsAt, now)),
          ),
        )
        .orderBy(desc(suspensions.startsAt))
        .limit(1);
      return row ? toSuspension(row) : null;
    },
    async liftActive(tx, userId, liftedAt, liftedBy) {
      const executor = toDbTransaction(tx);
      const updated = await executor
        .update(suspensions)
        .set({ liftedAt, liftedBy })
        .where(and(eq(suspensions.userId, userId), isNull(suspensions.liftedAt)))
        .returning({ id: suspensions.id });
      return updated.length;
    },
  };
}
