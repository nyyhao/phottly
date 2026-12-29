import type { Clock, IdGenerator } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { prorateCreditsForRefund } from '../../../domain/models/refund-proration';
import type { PurchaseRepository, StripeChargeRefunded, SubscriptionRepository } from '../../ports';
import { recordClawback, type RecordClawbackDeps } from '../shared/record-clawback';
import { resolveSubscriptionByCustomer } from '../shared/resolve-subscription-by-customer';
export type HandleChargeRefundedDeps = RecordClawbackDeps & {
  readonly purchases: PurchaseRepository;
  readonly subscriptions: SubscriptionRepository;
  readonly ids: IdGenerator;
  readonly clock: Clock;
};
type ClawbackTarget =
  | {
      readonly kind: 'purchase';
      readonly userId: UserId;
      readonly purchaseId: string;
      readonly totalCredits: number;
    }
  | {
      readonly kind: 'subscription';
      readonly userId: UserId;
      readonly subscriptionId: string;
      readonly totalCredits: number;
    };
export const makeHandleChargeRefunded =
  (deps: HandleChargeRefundedDeps) =>
  async (data: StripeChargeRefunded): Promise<void> => {
    const existing = await deps.refunds.getByProviderRefundId('stripe', data.refundId);
    if (existing) return;
    const target = await resolveTarget(deps, data);
    if (!target) return;
    const creditsRequested = prorateCreditsForRefund(
      target.totalCredits,
      data.amountRefundedMinor,
      data.amountCapturedMinor,
    );
    await recordClawback(deps, {
      refundId: deps.ids.newId(),
      userId: target.userId,
      provider: 'stripe',
      providerRefundId: data.refundId,
      kind: 'refund',
      purchaseId: target.kind === 'purchase' ? target.purchaseId : null,
      subscriptionId: target.kind === 'subscription' ? target.subscriptionId : null,
      amountMinor: BigInt(data.amountRefundedMinor),
      currency: data.currency.toUpperCase(),
      creditsRequested,
      reason: target.kind === 'purchase' ? 'Stripe credit purchase refund' : 'Stripe subscription refund',
    });
  };
async function resolveTarget(
  deps: HandleChargeRefundedDeps,
  data: StripeChargeRefunded,
): Promise<ClawbackTarget | null> {
  const purchase = data.paymentIntentId
    ? await deps.purchases.getByProviderPaymentId('stripe', data.paymentIntentId)
    : null;
  if (purchase)
    return { kind: 'purchase', userId: purchase.userId, purchaseId: purchase.id, totalCredits: purchase.credits };
  const subscription = data.customerId
    ? await resolveSubscriptionByCustomer(deps.subscriptions, 'stripe', data.customerId, deps.clock.now())
    : null;
  if (subscription) {
    return {
      kind: 'subscription',
      userId: subscription.userId,
      subscriptionId: subscription.id,
      totalCredits: subscription.monthlyCredits,
    };
  }
  return null;
}
