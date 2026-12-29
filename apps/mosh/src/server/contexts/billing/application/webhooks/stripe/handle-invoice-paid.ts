import type { Clock, UnitOfWork } from '@/server/kernel/application/ports';
import { dueSubscriptionGrants } from '../../../domain/models/subscription-grants';
import type { CreditsLedgerPort, OpsNotifier, StripeInvoicePaid, SubscriptionRepository } from '../../ports';
import { hasActiveOtherProviderSubscription } from '../shared/other-provider-active';
import { notifyBestEffort } from '../shared/notify-best-effort';
export type HandleInvoicePaidDeps = {
  readonly uow: UnitOfWork;
  readonly subscriptions: SubscriptionRepository;
  readonly credits: CreditsLedgerPort;
  readonly ops: OpsNotifier;
  readonly clock: Clock;
};
export const makeHandleInvoicePaid =
  (deps: HandleInvoicePaidDeps) =>
  async (data: StripeInvoicePaid): Promise<void> => {
    if (!data.subscriptionId) return;
    const subscription = await deps.subscriptions.getByProviderSubscriptionId('stripe', data.subscriptionId);
    if (!subscription) return;
    const granted = await deps.uow.run(async (tx) => {
      const siblings = await deps.subscriptions.listByUserId(subscription.userId, tx);
      if (hasActiveOtherProviderSubscription(siblings, 'stripe', deps.clock.now())) return false;
      const due = dueSubscriptionGrants(subscription, deps.clock.now()).at(-1);
      if (!due) return false;
      await deps.credits.grant(tx, {
        userId: subscription.userId,
        amount: due.credits,
        reason: 'subscription_grant',
        reference: { type: 'subscription_period', id: due.grantKey },
        idempotencyKey: due.grantKey,
      });
      return true;
    });
    if (granted) {
      await notifyBestEffort(deps.ops, {
        kind: 'subscription_started',
        userId: subscription.userId,
        planTier: subscription.planTier,
        provider: 'stripe',
        isRenewal: true,
      });
    }
  };
