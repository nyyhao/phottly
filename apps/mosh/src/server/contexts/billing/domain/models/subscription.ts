import type { UserId } from '@/server/kernel/domain/brand';
import {
  ACTIVE_SUBSCRIPTION_STATUSES,
  type BillingCycle,
  type Environment,
  type Provider,
  type Store,
  type SubscriptionStatus,
} from '../vocabulary';
import type { PlanTier } from './plan-catalog';
export type Subscription = {
  readonly id: string;
  readonly userId: UserId;
  readonly provider: Provider;
  readonly providerSubscriptionId: string | null;
  readonly providerCustomerId: string | null;
  readonly providerProductId: string | null;
  readonly grantedBy: UserId | null;
  readonly store: Store | null;
  readonly planTier: PlanTier;
  readonly billingCycle: BillingCycle;
  readonly monthlyCredits: number;
  readonly status: SubscriptionStatus;
  readonly currentPeriodStart: Date;
  readonly currentPeriodEnd: Date;
  readonly cancelAtPeriodEnd: boolean;
  readonly canceledAt: Date | null;
  readonly environment: Environment;
  readonly originalTransactionId: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};
export function isCurrentlyActive(subscription: Subscription, now: Date): boolean {
  return (
    (ACTIVE_SUBSCRIPTION_STATUSES as readonly SubscriptionStatus[]).includes(subscription.status) &&
    subscription.currentPeriodEnd.getTime() > now.getTime()
  );
}
const TIER_RANK: Readonly<Record<PlanTier, number>> = { studio: 1, atelier: 2, maison: 3 };
export function selectBestActiveSubscription(
  subscriptions: readonly Subscription[],
  now: Date,
): Subscription | null {
  const active = subscriptions.filter((subscription) => isCurrentlyActive(subscription, now));
  if (active.length === 0) return null;
  return [...active].sort((left, right) => {
    const cancelScore = Number(!left.cancelAtPeriodEnd) - Number(!right.cancelAtPeriodEnd);
    if (cancelScore !== 0) return -cancelScore;
    const tierScore = TIER_RANK[right.planTier] - TIER_RANK[left.planTier];
    if (tierScore !== 0) return tierScore;
    const periodEndScore = right.currentPeriodEnd.getTime() - left.currentPeriodEnd.getTime();
    if (periodEndScore !== 0) return periodEndScore;
    return right.createdAt.getTime() - left.createdAt.getTime();
  })[0]!;
}
