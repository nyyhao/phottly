import type { Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { isWebCreditPackId, webCreditPack } from '../../../domain/models/credit-packs';
import type { StripeCheckoutCompleted } from '../../ports';
import type { CreditsLedgerPort, OpsNotifier, PurchaseRepository } from '../../ports';
import { notifyBestEffort } from '../shared/notify-best-effort';
export type HandleCheckoutCompletedDeps = {
  readonly uow: UnitOfWork;
  readonly purchases: PurchaseRepository;
  readonly credits: CreditsLedgerPort;
  readonly ops: OpsNotifier;
  readonly ids: IdGenerator;
  readonly clock: Clock;
};
export const makeHandleCheckoutCompleted =
  (deps: HandleCheckoutCompletedDeps) =>
  async (data: StripeCheckoutCompleted): Promise<void> => {
    if (!data.paid) return;
    if (data.metadata.productType !== 'credits') return;
    const userId = data.metadata.userId as UserId | undefined;
    const packId = data.metadata.packId;
    if (!userId || !packId || !isWebCreditPackId(packId)) return;
    const pack = webCreditPack(packId);
    const amount = data.amountTotalMinor;
    if (amount !== Math.round(pack.priceUsd * 100) || data.currency?.toLowerCase() !== 'usd')
      throw new Error('Stripe payment does not match the credit pack price and currency.');
    const providerPaymentId = data.paymentIntentId ?? data.sessionId;
    const purchaseId = deps.ids.newId();
    await deps.uow.run(async (tx) => {
      const existing = await deps.purchases.getByProviderPaymentId('stripe', providerPaymentId, tx);
      if (existing) return;
      const grant = await deps.credits.grant(tx, {
        userId,
        amount: pack.credits,
        reason: 'purchase',
        reference: { type: 'purchase', id: purchaseId },
        idempotencyKey: `purchase:stripe:${providerPaymentId}`,
      });
      await deps.purchases.insert(tx, {
        id: purchaseId,
        userId,
        provider: 'stripe',
        providerPaymentId,
        packId: pack.id,
        credits: pack.credits,
        amountMinor: BigInt(amount),
        currency: 'USD',
        taxIncluded: null,
        status: 'completed',
        purchasedAt: deps.clock.now(),
        grantEntryId: grant.entryId,
      });
    });
    await notifyBestEffort(deps.ops, {
      kind: 'purchase',
      userId,
      credits: pack.credits,
      priceUsd: pack.priceUsd,
      provider: 'stripe',
    });
  };
