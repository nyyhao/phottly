import type { UnitOfWork } from '@/server/kernel/application/ports';
import type { OpsNotifier, SubscriptionRepository } from '../../ports';
import { notifyBestEffort } from '../shared/notify-best-effort';
export type HandleInvoicePaymentFailedDeps = {
  readonly uow: UnitOfWork;
  readonly subscriptions: SubscriptionRepository;
  readonly ops: OpsNotifier;
};
export const makeHandleInvoicePaymentFailed =
  (deps: HandleInvoicePaymentFailedDeps) =>
  async (data: { readonly subscriptionId: string | null }): Promise<void> => {
    if (!data.subscriptionId) return;
    const subscription = await deps.subscriptions.getByProviderSubscriptionId('stripe', data.subscriptionId);
    if (!subscription) return;
    await deps.uow.run((tx) => deps.subscriptions.save(tx, { ...subscription, status: 'past_due' }));
    await notifyBestEffort(deps.ops, { kind: 'billing_issue', userId: subscription.userId, provider: 'stripe' });
  };
