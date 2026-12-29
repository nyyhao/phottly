import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { UserId } from '@/server/kernel/domain/brand';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import type { StartableModeKey } from '../../domain/modes/mode-keys';
import type { RecentPlan } from '../modes/mode-adapter-deps';
import { runs, runSlots } from './schema';
const planSchema = z.record(z.string(), z.unknown());
export function createRecentPlans(
  db: Database,
): (ownerId: UserId, mode: StartableModeKey, limit: number) => Promise<readonly RecentPlan[]> {
  return async (ownerId, mode, limit) => {
    const rows = await db
      .select({
        title: runSlots.title,
        plan: runSlots.plan,
        createdAt: runs.createdAt,
        slotIndex: runSlots.slotIndex,
      })
      .from(runSlots)
      .innerJoin(runs, eq(runSlots.runId, runs.id))
      .where(and(eq(runs.userId, ownerId), eq(runs.mode, mode), eq(runSlots.status, 'delivered')))
      .orderBy(desc(runs.createdAt), desc(runSlots.slotIndex))
      .limit(limit);
    return rows.map((row) => {
      const parsed = row.plan === null ? null : planSchema.safeParse(row.plan);
      return { title: row.title, plan: parsed && parsed.success ? parsed.data : null };
    });
  };
}
