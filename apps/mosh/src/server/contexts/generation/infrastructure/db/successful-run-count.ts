import { and, count, eq } from 'drizzle-orm';
import type { UserId } from '@/server/kernel/domain/brand';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import { runs } from './schema';
export function createSuccessfulRunCount(db: Database): (ownerId: UserId) => Promise<number> {
  return async (ownerId) => {
    const [row] = await db
      .select({ count: count() })
      .from(runs)
      .where(and(eq(runs.userId, ownerId), eq(runs.status, 'completed')));
    return row?.count ?? 0;
  };
}
