import type { Clock, UnitOfWork } from '@/server/kernel/application/ports';
import type { OpsNotifier, StripeSubscriptionSnapshot, SubscriptionRepository } from '../../ports';
import { notifyBestEffort } from '../shared/notify-best-effort';
export type HandleSubscriptionDeletedDeps = {
  readonly uow: UnitOfWork;
  readonly subscriptions: SubscriptionRepository;
  readonly ops: OpsNotifier;
  readonly clock: Clock;
};
export const makeHandleSubscriptionDeleted =
  (deps: HandleSubscriptionDeletedDeps) =>
  async (data: StripeSubscriptionSnapshot): Promise<void> => {
    const existing = await deps.subscriptions.getByProviderSubscriptionId('stripe', data.subscriptionId);
    if (!existing) return;
    await deps.uow.run((tx) =>
      deps.subscriptions.save(tx, {
        ...existing,
        status: 'canceled',
        cancelAtPeriodEnd: false,
        canceledAt: deps.clock.now(),
      }),
    );
    await notifyBestEffort(deps.ops, {
      kind: 'subscription_changed',
      userId: existing.userId,
      status: 'canceled',
      cancelAtPeriodEnd: false,
    });
  };
