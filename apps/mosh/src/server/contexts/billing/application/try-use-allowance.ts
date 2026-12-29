import type { Clock, Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { currentAllowancePeriodStart } from '../domain/models/allowance-period';
import { allowanceLimitForTier } from '../domain/models/plan-catalog';
import { selectBestActiveSubscription } from '../domain/models/subscription';
import type { Allowance } from '../domain/vocabulary';
import type { AllowanceUsageRepository, SubscriptionRepository } from './ports';
export type TryUseAllowanceDeps = {
  readonly subscriptions: SubscriptionRepository;
  readonly allowanceUsage: AllowanceUsageRepository;
  readonly clock: Clock;
};
export const makeTryUseAllowance =
  (deps: TryUseAllowanceDeps) =>
  async (tx: Transaction, userId: UserId, allowance: Allowance): Promise<boolean> => {
    const now = deps.clock.now();
    const subscriptions = await deps.subscriptions.listByUserId(userId, tx);
    const best = selectBestActiveSubscription(subscriptions, now);
    if (!best) return false;
    const limit = allowanceLimitForTier(best.planTier, allowance);
    if (limit === null) return false;
    return deps.allowanceUsage.tryUse(tx, userId, allowance, currentAllowancePeriodStart(now), limit);
  };
