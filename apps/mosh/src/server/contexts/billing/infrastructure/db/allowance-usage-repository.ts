import { and, eq, lt, sql } from 'drizzle-orm';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { AllowanceUsageRepository } from '../../application/ports';
import { allowanceUsage } from './schema';
export function createAllowanceUsageRepository(_db: Database): AllowanceUsageRepository {
  return {
    async tryUse(tx: Transaction, userId: UserId, allowance: string, periodStart: string, limit: number) {
      const executor = toDbTransaction(tx);
      const [row] = await executor
        .insert(allowanceUsage)
        .values({ userId, allowance: allowance as never, periodStart, used: 1 })
        .onConflictDoUpdate({
          target: [allowanceUsage.userId, allowanceUsage.allowance, allowanceUsage.periodStart],
          set: { used: sql`${allowanceUsage.used} + 1` },
          setWhere: lt(allowanceUsage.used, limit),
        })
        .returning({ used: allowanceUsage.used });
      if (row) return true;
      const [current] = await executor
        .select({ used: allowanceUsage.used })
        .from(allowanceUsage)
        .where(
          and(
            eq(allowanceUsage.userId, userId),
            eq(allowanceUsage.allowance, allowance as never),
            eq(allowanceUsage.periodStart, periodStart),
          ),
        );
      return current !== undefined && current.used < limit;
    },
    async release(tx: Transaction, userId: UserId, allowance: string, periodStart: string) {
      await toDbTransaction(tx)
        .update(allowanceUsage)
        .set({ used: sql`greatest(${allowanceUsage.used} - 1, 0)` })
        .where(
          and(
            eq(allowanceUsage.userId, userId),
            eq(allowanceUsage.allowance, allowance as never),
            eq(allowanceUsage.periodStart, periodStart),
          ),
        );
    },
  };
}
