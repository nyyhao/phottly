import type { Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { findMobileCreditPack } from '../../../domain/models/credit-packs';
import { findRevenueCatSubscriptionProduct } from '../../../domain/models/revenuecat-catalog';
import type { RevenueCatRefund, SubscriptionRepository } from '../../ports';
import { isUuid } from '../shared/is-uuid';
import { recordClawback, type RecordClawbackDeps } from '../shared/record-clawback';
export type HandleRefundDeps = RecordClawbackDeps & {
  readonly subscriptions: SubscriptionRepository;
  readonly ids: IdGenerator;
  readonly clock: Clock;
  readonly uow: UnitOfWork;
};
export const makeHandleRefund =
  (deps: HandleRefundDeps) =>
  async (data: RevenueCatRefund): Promise<void> => {
    if (!isUuid(data.appUserId)) return;
    const userId = data.appUserId as UserId;
    const existing = await deps.refunds.getByProviderRefundId('revenuecat', data.eventId);
    if (existing) return;
    const pack = findMobileCreditPack(data.productId);
    if (pack) {
      await recordClawback(deps, {
        refundId: deps.ids.newId(),
        userId,
        provider: 'revenuecat',
        providerRefundId: data.eventId,
        kind: 'refund',
        purchaseId: null,
        subscriptionId: null,
        amountMinor: null,
        currency: null,
        creditsRequested: pack.credits,
        reason: 'RevenueCat credit purchase refund',
      });
      return;
    }
    const product = findRevenueCatSubscriptionProduct(data.productId);
    if (!product) return;
    const externalSubscriptionId = data.originalTransactionId ?? data.transactionId;
    const subscription = externalSubscriptionId
      ? await deps.subscriptions.getByProviderSubscriptionId('revenuecat', externalSubscriptionId)
      : null;
    await recordClawback(deps, {
      refundId: deps.ids.newId(),
      userId,
      provider: 'revenuecat',
      providerRefundId: data.eventId,
      kind: 'refund',
      purchaseId: null,
      subscriptionId: subscription?.id ?? null,
      amountMinor: null,
      currency: null,
      creditsRequested: product.creditsPerPeriod,
      reason: 'RevenueCat subscription refund',
    });
    if (subscription) {
      await deps.uow.run((tx) =>
        deps.subscriptions.save(tx, {
          ...subscription,
          status: 'canceled',
          cancelAtPeriodEnd: false,
          canceledAt: deps.clock.now(),
        }),
      );
    }
  };
