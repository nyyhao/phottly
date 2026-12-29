import type { Actor, Clock } from '@/server/kernel/application/ports';
import { PLAN_CATALOG, PLAN_TIERS, type PlanTier } from '../domain/models/plan-catalog';
import { selectBestActiveSubscription } from '../domain/models/subscription';
import {
  isEligibleForWinback,
  WINBACK_DISCOUNT_PERCENT,
  WINBACK_DISQUALIFYING_STATUSES,
} from '../domain/models/winback';
import type { ModeEntitlement } from '../domain/vocabulary';
import { billingErrors } from './errors';
import type { IdentityPort, SubscriptionRepository } from './ports';
export type PlanOffering = {
  readonly tier: PlanTier;
  readonly name: string;
  readonly monthlyCredits: number;
  readonly entitlements: readonly ModeEntitlement[];
  readonly pricing: {
    readonly monthly: number;
    readonly yearly: number;
  };
};
export type PlanCatalogResult = {
  readonly plans: readonly PlanOffering[];
  readonly winback: {
    readonly discountPercent: number;
  } | null;
};
export type GetPlanCatalogDeps = {
  readonly subscriptions: SubscriptionRepository;
  readonly identity: IdentityPort;
  readonly clock: Clock;
};
export const makeGetPlanCatalog =
  (deps: GetPlanCatalogDeps) =>
  async (actor: Actor): Promise<PlanCatalogResult> => {
    if (actor.kind !== 'user') throw billingErrors.actorNotUser();
    const plans = PLAN_TIERS.map((tier) => {
      const entry = PLAN_CATALOG[tier];
      return {
        tier,
        name: entry.name,
        monthlyCredits: entry.monthlyCredits,
        entitlements: entry.entitlements,
        pricing: entry.pricing,
      };
    });
    const now = deps.clock.now();
    const subscriptions = await deps.subscriptions.listByUserId(actor.userId);
    if (selectBestActiveSubscription(subscriptions, now)) return { plans, winback: null };
    const [accountCreatedAt, hasPriorLiveSubscription] = await Promise.all([
      deps.identity.accountCreatedAt(actor.userId),
      deps.subscriptions.hasEverHeldStatus(actor.userId, WINBACK_DISQUALIFYING_STATUSES),
    ]);
    const eligible = isEligibleForWinback(
      { billingCycle: 'monthly', accountCreatedAt, hasPriorLiveSubscription },
      now,
    );
    return { plans, winback: eligible ? { discountPercent: WINBACK_DISCOUNT_PERCENT } : null };
  };
