import type { Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { findRevenueCatSubscriptionProduct } from '../../../domain/models/revenuecat-catalog';
import { dueSubscriptionGrants } from '../../../domain/models/subscription-grants';
import type { BillingCycle, Store, SubscriptionStatus } from '../../../domain/vocabulary';
import type {
  CreditsLedgerPort,
  OpsNotifier,
  RevenueCatSubscriptionEvent,
  SubscriptionRepository,
} from '../../ports';
import { hasActiveOtherProviderSubscription } from '../shared/other-provider-active';
import { isUuid } from '../shared/is-uuid';
import { notifyBestEffort } from '../shared/notify-best-effort';
export type HandleSubscriptionEventDeps = {
  readonly uow: UnitOfWork;
  readonly subscriptions: SubscriptionRepository;
  readonly credits: CreditsLedgerPort;
  readonly ops: OpsNotifier;
  readonly ids: IdGenerator;
  readonly clock: Clock;
};
const PAST_DUE_EVENT_TYPES = new Set(['BILLING_ISSUE']);
const EXPIRED_EVENT_TYPES = new Set(['EXPIRATION']);
export const makeHandleSubscriptionEvent =
  (deps: HandleSubscriptionEventDeps) =>
  async (eventType: string, data: RevenueCatSubscriptionEvent): Promise<void> => {
    if (!isUuid(data.appUserId)) return;
    const product = findRevenueCatSubscriptionProduct(data.productId);
    if (!product) return;
    const externalSubscriptionId = data.originalTransactionId ?? data.transactionId;
    if (!externalSubscriptionId) return;
    const userId = data.appUserId as UserId;
    const status: SubscriptionStatus = PAST_DUE_EVENT_TYPES.has(eventType)
      ? 'past_due'
      : EXPIRED_EVENT_TYPES.has(eventType)
        ? 'canceled'
        : 'active';
    const cancelAtPeriodEnd = eventType === 'CANCELLATION';
    const now = deps.clock.now();
    const periodStart = data.purchasedAt ?? now;
    const periodEnd = data.expirationAt ?? fallbackPeriodEnd(periodStart, product.billingCycle);
    const newId = deps.ids.newId();
    const outcome = await deps.uow.run(async (tx) => {
      const siblings = await deps.subscriptions.listByUserId(userId, tx);
      const saved = await deps.subscriptions.upsertByProviderSubscriptionId(tx, {
        id: newId,
        userId,
        provider: 'revenuecat',
        providerSubscriptionId: externalSubscriptionId,
        providerCustomerId: data.appUserId,
        providerProductId: data.productId,
        grantedBy: null,
        store: normalizeStore(data.store),
        planTier: product.planTier,
        billingCycle: product.billingCycle,
        monthlyCredits: product.creditsPerPeriod,
        status,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd,
        canceledAt: status === 'canceled' ? now : null,
        environment: data.environment === 'SANDBOX' ? 'sandbox' : 'production',
        originalTransactionId: data.originalTransactionId,
      });
      if (status !== 'active') return { saved, granted: false };
      if (hasActiveOtherProviderSubscription(siblings, 'revenuecat', now)) return { saved, granted: false };
      const due = dueSubscriptionGrants(saved, now).at(-1);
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
        planTier: product.planTier,
        provider: 'revenuecat',
        isRenewal: eventType === 'RENEWAL',
      });
    }
    if (outcome.saved.status === 'past_due') {
      await notifyBestEffort(deps.ops, { kind: 'billing_issue', userId, provider: 'revenuecat' });
    } else if (cancelAtPeriodEnd || outcome.saved.status !== 'active') {
      await notifyBestEffort(deps.ops, {
        kind: 'subscription_changed',
        userId,
        status: outcome.saved.status,
        cancelAtPeriodEnd: outcome.saved.cancelAtPeriodEnd,
      });
    }
  };
function fallbackPeriodEnd(start: Date, billingCycle: BillingCycle): Date {
  const end = new Date(start);
  if (billingCycle === 'weekly') end.setUTCDate(end.getUTCDate() + 7);
  else if (billingCycle === 'yearly') end.setUTCMonth(end.getUTCMonth() + 12);
  else end.setUTCMonth(end.getUTCMonth() + 1);
  return end;
}
function normalizeStore(value: string | null): Store | null {
  switch (value) {
    case 'APP_STORE':
      return 'app_store';
    case 'PLAY_STORE':
      return 'play_store';
    case 'STRIPE':
      return 'stripe';
    default:
      return null;
  }
}
