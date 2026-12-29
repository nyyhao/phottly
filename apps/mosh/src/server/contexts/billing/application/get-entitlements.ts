import type { Clock } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { PLAN_CATALOG, entitlementsForTier, type PlanTier } from '../domain/models/plan-catalog';
import { selectBestActiveSubscription } from '../domain/models/subscription';
import type { Allowance, ModeEntitlement } from '../domain/vocabulary';
import type { SubscriptionRepository } from './ports';
export type Entitlements = {
  readonly hasActiveSubscription: boolean;
  readonly planTier: PlanTier | null;
  readonly modes: ReadonlySet<ModeEntitlement>;
  readonly allowances: ReadonlySet<Allowance>;
};
export type GetEntitlementsDeps = {
  readonly subscriptions: SubscriptionRepository;
  readonly clock: Clock;
};
export const makeGetEntitlements =
  (deps: GetEntitlementsDeps) =>
  async (userId: UserId): Promise<Entitlements> => {
    const subscriptions = await deps.subscriptions.listByUserId(userId);
    const best = selectBestActiveSubscription(subscriptions, deps.clock.now());
    if (!best) return { hasActiveSubscription: false, planTier: null, modes: new Set(), allowances: new Set() };
    return {
      hasActiveSubscription: true,
      planTier: best.planTier,
      modes: entitlementsForTier(best.planTier),
      allowances: new Set(PLAN_CATALOG[best.planTier].allowances.map((rule) => rule.allowance)),
    };
  };
