import type { Actor, Clock } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { PlanTier } from '../domain/models/plan-catalog';
import { selectBestActiveSubscription } from '../domain/models/subscription';
import type { BillingCycle, Provider, SubscriptionStatus } from '../domain/vocabulary';
import { billingErrors } from './errors';
import type { SubscriptionRepository } from './ports';
export type SubscriptionSummary =
  | {
      readonly hasActiveSubscription: false;
    }
  | {
      readonly hasActiveSubscription: true;
      readonly planTier: PlanTier;
      readonly billingCycle: BillingCycle;
      readonly monthlyCredits: number;
      readonly status: SubscriptionStatus;
      readonly currentPeriodEnd: Date;
      readonly cancelAtPeriodEnd: boolean;
      readonly provider: Provider;
    };
export type GetSubscriptionSummaryDeps = {
  readonly subscriptions: SubscriptionRepository;
  readonly clock: Clock;
};
export const makeGetSubscriptionSummary =
  (deps: GetSubscriptionSummaryDeps) =>
  async (actor: Actor, userId?: UserId): Promise<SubscriptionSummary> => {
    if (actor.kind !== 'user') throw billingErrors.actorNotUser();
    if (userId !== undefined && userId !== actor.userId && !actor.isAdmin) throw billingErrors.summaryForbidden();
    const subscriptions = await deps.subscriptions.listByUserId(userId ?? actor.userId);
    const best = selectBestActiveSubscription(subscriptions, deps.clock.now());
    if (!best) return { hasActiveSubscription: false };
    return {
      hasActiveSubscription: true,
      planTier: best.planTier,
      billingCycle: best.billingCycle,
      monthlyCredits: best.monthlyCredits,
      status: best.status,
      currentPeriodEnd: best.currentPeriodEnd,
      cancelAtPeriodEnd: best.cancelAtPeriodEnd,
      provider: best.provider,
    };
  };
