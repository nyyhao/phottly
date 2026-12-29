import type { Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { findMobileCreditPack } from '../../../domain/models/credit-packs';
import type {
  CreditsLedgerPort,
  OpsNotifier,
  PurchaseRepository,
  RevenueCatConsumablePurchase,
} from '../../ports';
import { isUuid } from '../shared/is-uuid';
import { notifyBestEffort } from '../shared/notify-best-effort';
export type HandleConsumablePurchaseDeps = {
  readonly uow: UnitOfWork;
  readonly purchases: PurchaseRepository;
  readonly credits: CreditsLedgerPort;
  readonly ops: OpsNotifier;
  readonly ids: IdGenerator;
  readonly clock: Clock;
};
export const makeHandleConsumablePurchase =
  (deps: HandleConsumablePurchaseDeps) =>
  async (data: RevenueCatConsumablePurchase): Promise<void> => {
    if (!isUuid(data.appUserId)) return;
    const pack = findMobileCreditPack(data.productId);
    if (!pack) return;
    const userId = data.appUserId as UserId;
    const providerPaymentId = data.transactionId ?? `revenuecat:${data.productId}:${data.appUserId}`;
    const purchaseId = deps.ids.newId();
    await deps.uow.run(async (tx) => {
      const existing = await deps.purchases.getByProviderPaymentId('revenuecat', providerPaymentId, tx);
      if (existing) return;
      const grant = await deps.credits.grant(tx, {
        userId,
        amount: pack.credits,
        reason: 'purchase',
        reference: { type: 'purchase', id: purchaseId },
        idempotencyKey: `purchase:revenuecat:${providerPaymentId}`,
      });
      await deps.purchases.insert(tx, {
        id: purchaseId,
        userId,
        provider: 'revenuecat',
        providerPaymentId,
        packId: pack.id,
        credits: pack.credits,
        amountMinor: BigInt(Math.round((data.priceUsd ?? pack.priceUsd) * 100)),
        currency: (data.currency ?? 'USD').toUpperCase(),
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
      priceUsd: data.priceUsd ?? pack.priceUsd,
      provider: 'revenuecat',
    });
  };
