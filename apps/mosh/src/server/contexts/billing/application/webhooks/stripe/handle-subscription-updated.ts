import type { Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { PLAN_CATALOG, isPlanTier } from '../../../domain/models/plan-catalog';
import { dueSubscriptionGrants } from '../../../domain/models/subscription-grants';
import { isBillingCycle } from '../../../domain/vocabulary';
import type {
  CreditsLedgerPort,
  OpsNotifier,
  StripeSubscriptionSnapshot,
  SubscriptionRepository,
} from '../../ports';
import { hasActiveOtherProviderSubscription } from '../shared/other-provider-active';
import { notifyBestEffort } from '../shared/notify-best-effort';
export type HandleSubscriptionUpdatedDeps = {
  readonly uow: UnitOfWork;
  readonly subscriptions: SubscriptionRepository;
  readonly credits: CreditsLedgerPort;
  readonly ops: OpsNotifier;
  readonly ids: IdGenerator;
  readonly clock: Clock;
};
export const makeHandleSubscriptionUpdated =
  (deps: HandleSubscriptionUpdatedDeps) =>
  async (data: StripeSubscriptionSnapshot): Promise<void> => {
    const userId = data.metadata.userId as UserId | undefined;
    const planTier = data.metadata.planTier;
    const billingCycle = data.metadata.billingCycle;
    if (!userId || !planTier || !isPlanTier(planTier) || !billingCycle || !isBillingCycle(billingCycle)) return;
    const entry = PLAN_CATALOG[planTier];
    const newId = deps.ids.newId();
    const outcome = await deps.uow.run(async (tx) => {
      const siblings = await deps.subscriptions.listByUserId(userId, tx);
      const saved = await deps.subscriptions.upsertByProviderSubscriptionId(tx, {
        id: newId,
        userId,
        provider: 'stripe',
        providerSubscriptionId: data.subscriptionId,
        providerCustomerId: data.customerId,
        providerProductId: data.priceId,
        grantedBy: null,
        store: 'stripe',
        planTier,
        billingCycle,
        monthlyCredits: entry.monthlyCredits,
        status: data.status,
        currentPeriodStart: data.currentPeriodStart,
        currentPeriodEnd: data.currentPeriodEnd,
        cancelAtPeriodEnd: data.cancelAtPeriodEnd,
        canceledAt: data.canceledAt,
        environment: data.environment,
        originalTransactionId: null,
      });
      if (data.status !== 'active' && data.status !== 'trialing') return { saved, granted: false };
      if (hasActiveOtherProviderSubscription(siblings, 'stripe', deps.clock.now()))
        return { saved, granted: false };
      const due = dueSubscriptionGrants(saved, deps.clock.now()).at(-1);
      if (!due) return { saved, granted: false };
      await deps.credits.grant(tx, {
        userId,
        amount: due.credits,
        reason: 'subscription_grant',
        reference: { type: 'subscription_period', id: due.grantKey },
        idempotencyKey: due.grantKey,
      });
      return { saved, granted: true };
    });
    if (outcome.granted) {
      await notifyBestEffort(deps.ops, {
        kind: 'subscription_started',
        userId,
        planTier,
        provider: 'stripe',
        isRenewal: false,
      });
    }
    if (data.cancelAtPeriodEnd || (outcome.saved.status !== 'active' && outcome.saved.status !== 'trialing')) {
      await notifyBestEffort(deps.ops, {
        kind: 'subscription_changed',
        userId,
        status: outcome.saved.status,
        cancelAtPeriodEnd: outcome.saved.cancelAtPeriodEnd,
      });
    }
  };
