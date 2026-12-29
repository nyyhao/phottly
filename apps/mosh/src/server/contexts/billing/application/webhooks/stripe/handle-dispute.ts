import type { Clock, IdGenerator } from '@/server/kernel/application/ports';
import { prorateCreditsForRefund } from '../../../domain/models/refund-proration';
import type { PurchaseRepository, StripeDisputeEvent } from '../../ports';
import { recordClawback, type RecordClawbackDeps } from '../shared/record-clawback';
export type HandleDisputeDeps = RecordClawbackDeps & {
  readonly purchases: PurchaseRepository;
  readonly ids: IdGenerator;
  readonly clock: Clock;
};
export const makeHandleDispute =
  (deps: HandleDisputeDeps) =>
  async (data: StripeDisputeEvent): Promise<void> => {
    const providerRefundId = `dispute:${data.disputeId}`;
    const existing = await deps.refunds.getByProviderRefundId('stripe', providerRefundId);
    if (existing) return;
    const purchase = data.paymentIntentId
      ? await deps.purchases.getByProviderPaymentId('stripe', data.paymentIntentId)
      : null;
    if (!purchase) return;
    const creditsRequested = prorateCreditsForRefund(purchase.credits, data.amountMinor, data.amountMinor);
    await recordClawback(deps, {
      refundId: deps.ids.newId(),
      userId: purchase.userId,
      provider: 'stripe',
      providerRefundId,
      kind: 'dispute',
      purchaseId: purchase.id,
      subscriptionId: null,
      amountMinor: BigInt(data.amountMinor),
      currency: data.currency.toUpperCase(),
      creditsRequested,
      reason: 'Stripe payment dispute',
    });
  };
