import { AppError } from '@/server/kernel/domain/errors';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import type { Subscription } from '../../domain/models/subscription';
import type { Provider, SubscriptionStatus, WebhookEventStatus } from '../../domain/vocabulary';
import type {
  AllowanceUsageRepository,
  BillingOpsEvent,
  ClawBackMovement,
  CreditsLedgerPort,
  GrantMovement,
  IdentityPort,
  NewSubscription,
  OpsNotifier,
  Purchase,
  PurchaseRepository,
  Refund,
  RefundRepository,
  RevenueCatGateway,
  RevenueCatWebhookEvent,
  StripeGateway,
  StripeWebhookEvent,
  SubscriptionRepository,
  WebhookClaim,
  WebhookEventRepository,
} from '../ports';
export function inMemorySubscriptions(): SubscriptionRepository & {
  all(): readonly Subscription[];
} {
  const rows = new Map<string, Subscription>();
  function toSubscription(
    input: NewSubscription & {
      readonly id: string;
    },
  ): Subscription {
    return { ...input, createdAt: new Date(), updatedAt: new Date() };
  }
  return {
    all: () => [...rows.values()],
    insert: async (_tx, subscription) => {
      const saved = toSubscription(subscription);
      rows.set(saved.id, saved);
      return saved;
    },
    save: async (_tx, subscription) => {
      rows.set(subscription.id, { ...subscription, updatedAt: new Date() });
    },
    getById: async (id) => rows.get(id) ?? null,
    getByProviderSubscriptionId: async (provider, providerSubscriptionId) =>
      [...rows.values()].find(
        (row) => row.provider === provider && row.providerSubscriptionId === providerSubscriptionId,
      ) ?? null,
    upsertByProviderSubscriptionId: async (_tx, subscription) => {
      const existing = [...rows.values()].find(
        (row) =>
          row.provider === subscription.provider &&
          row.providerSubscriptionId === subscription.providerSubscriptionId,
      );
      const saved = existing
        ? { ...existing, ...subscription, id: existing.id, createdAt: existing.createdAt, updatedAt: new Date() }
        : toSubscription(subscription);
      rows.set(saved.id, saved);
      return saved;
    },
    listByUserId: async (userId) => [...rows.values()].filter((row) => row.userId === userId),
    listActive: async (now) =>
      [...rows.values()].filter(
        (row) =>
          (row.status === 'active' || row.status === 'trialing') && row.currentPeriodEnd.getTime() > now.getTime(),
      ),
    hasEverHeldStatus: async (userId, statuses) =>
      [...rows.values()].some(
        (row) => row.userId === userId && (statuses as readonly SubscriptionStatus[]).includes(row.status),
      ),
    listByProviderCustomerId: async (provider, providerCustomerId) =>
      [...rows.values()].filter(
        (row) => row.provider === provider && row.providerCustomerId === providerCustomerId,
      ),
  };
}
export function inMemoryPurchases(): PurchaseRepository & {
  all(): readonly Purchase[];
} {
  const rows = new Map<string, Purchase>();
  return {
    all: () => [...rows.values()],
    insert: async (_tx, purchase) => {
      rows.set(purchase.id, purchase);
    },
    getByProviderPaymentId: async (provider, providerPaymentId) =>
      [...rows.values()].find((row) => row.provider === provider && row.providerPaymentId === providerPaymentId) ??
      null,
    updateStatus: async (_tx, id, status) => {
      const existing = rows.get(id);
      if (existing) rows.set(id, { ...existing, status });
    },
  };
}
export function inMemoryRefunds(): RefundRepository & {
  all(): readonly Refund[];
} {
  const rows = new Map<string, Refund>();
  return {
    all: () => [...rows.values()],
    insert: async (_tx, refund) => {
      rows.set(refund.id, refund);
    },
    getByProviderRefundId: async (provider, providerRefundId) =>
      [...rows.values()].find((row) => row.provider === provider && row.providerRefundId === providerRefundId) ??
      null,
  };
}
type WebhookEventRow = {
  status: WebhookEventStatus;
  eventType: string;
  livemode: boolean;
  processingStartedAt: number;
};
export function inMemoryWebhookEvents(): WebhookEventRepository {
  const rows = new Map<string, WebhookEventRow>();
  const key = (provider: Provider, eventId: string) => `${provider}:${eventId}`;
  return {
    claim: async (provider, eventId, eventType, livemode, _payload, staleAfterMs): Promise<WebhookClaim> => {
      const id = key(provider, eventId);
      const existing = rows.get(id);
      if (!existing) {
        rows.set(id, { status: 'processing', eventType, livemode, processingStartedAt: Date.now() });
        return 'claimed';
      }
      if (existing.status === 'failed') {
        rows.set(id, { ...existing, status: 'processing', processingStartedAt: Date.now() });
        return 'claimed';
      }
      if (existing.status === 'processing' && Date.now() - existing.processingStartedAt > staleAfterMs) {
        rows.set(id, { ...existing, processingStartedAt: Date.now() });
        return 'claimed';
      }
      return 'duplicate';
    },
    markProcessed: async (provider, eventId) => {
      const id = key(provider, eventId);
      const existing = rows.get(id);
      if (existing) rows.set(id, { ...existing, status: 'processed' });
    },
    markFailed: async (provider, eventId) => {
      const id = key(provider, eventId);
      const existing = rows.get(id);
      if (existing) rows.set(id, { ...existing, status: 'failed' });
    },
    getStatus: async (provider, eventId) => rows.get(key(provider, eventId))?.status ?? null,
  };
}
export function inMemoryAllowanceUsage(): AllowanceUsageRepository & {
  used(userId: UserId, allowance: string, periodStart: string): number;
} {
  const rows = new Map<string, number>();
  const key = (userId: UserId, allowance: string, periodStart: string) => `${userId}:${allowance}:${periodStart}`;
  return {
    used: (userId, allowance, periodStart) => rows.get(key(userId, allowance, periodStart)) ?? 0,
    tryUse: async (_tx, userId, allowance, periodStart, limit) => {
      const id = key(userId, allowance, periodStart);
      const current = rows.get(id) ?? 0;
      if (current >= limit) return false;
      rows.set(id, current + 1);
      return true;
    },
    release: async (_tx, userId, allowance, periodStart) => {
      const id = key(userId, allowance, periodStart);
      rows.set(id, Math.max(0, (rows.get(id) ?? 0) - 1));
    },
  };
}
export function inMemoryCreditsLedgerPort(): CreditsLedgerPort & {
  balances: Map<UserId, number>;
} {
  const balances = new Map<UserId, number>();
  const grantsByKey = new Map<
    string,
    {
      entryId: LedgerEntryId;
      balance: number;
    }
  >();
  const clawbacksByKey = new Map<
    string,
    {
      entryId: LedgerEntryId | null;
      balance: number;
      clawedBack: number;
    }
  >();
  let nextEntryId = 1;
  return {
    balances,
    grant: async (_tx, movement: GrantMovement) => {
      const existing = grantsByKey.get(movement.idempotencyKey);
      if (existing) return existing;
      const balance = (balances.get(movement.userId) ?? 0) + movement.amount;
      balances.set(movement.userId, balance);
      const result = { entryId: `entry-${nextEntryId++}` as LedgerEntryId, balance };
      grantsByKey.set(movement.idempotencyKey, result);
      return result;
    },
    clawBack: async (_tx, movement: ClawBackMovement) => {
      const existing = clawbacksByKey.get(movement.idempotencyKey);
      if (existing) return existing;
      const current = balances.get(movement.userId) ?? 0;
      const clawedBack = Math.min(current, movement.amount);
      const balance = current - clawedBack;
      balances.set(movement.userId, balance);
      const result =
        clawedBack === 0
          ? { entryId: null, balance, clawedBack: 0 }
          : { entryId: `entry-${nextEntryId++}` as LedgerEntryId, balance, clawedBack };
      clawbacksByKey.set(movement.idempotencyKey, result);
      return result;
    },
  };
}
export function recordingOpsNotifier(): OpsNotifier & {
  events: BillingOpsEvent[];
} {
  const events: BillingOpsEvent[] = [];
  return { events, notifyOps: async (event) => void events.push(event) };
}
export function fakeIdentity(
  byUserId: ReadonlyMap<UserId, Date> = new Map(),
  fallback = new Date('2020-01-01T00:00:00Z'),
): IdentityPort {
  return { accountCreatedAt: async (userId) => byUserId.get(userId) ?? fallback };
}
export function fakeStripeGateway(): StripeGateway & {
  checkoutSessions: unknown[];
  portalSessions: unknown[];
} {
  const checkoutSessions: unknown[] = [];
  const portalSessions: unknown[] = [];
  return {
    checkoutSessions,
    portalSessions,
    createCheckoutSession: async (input) => {
      checkoutSessions.push(input);
      return { redirectUrl: 'https://checkout.stripe.test/session' };
    },
    createBillingPortalSession: async (customerId, returnUrl) => {
      portalSessions.push({ customerId, returnUrl });
      return { url: 'https://billing.stripe.test/portal' };
    },
    ensureCustomer: async (userId, existingCustomerId) => existingCustomerId ?? `cus_${userId}`,
    ensureWinbackCoupon: async () => undefined,
    verifyWebhookEvent: (payload) => {
      if (!payload)
        throw new AppError(
          'unauthenticated',
          'billing.invalid_webhook_signature',
          'Invalid stripe webhook signature.',
        );
      return JSON.parse(payload) as StripeWebhookEvent;
    },
  };
}
const FAKE_REVENUECAT_SECRET = 'test-secret';
export function fakeRevenueCatGateway(): RevenueCatGateway {
  return {
    verifyWebhookEvent: (rawBody, authorizationHeader) => {
      const bearer = authorizationHeader?.replace(/^Bearer\s+/i, '').trim();
      if (authorizationHeader !== FAKE_REVENUECAT_SECRET && bearer !== FAKE_REVENUECAT_SECRET) {
        throw new AppError(
          'unauthenticated',
          'billing.invalid_webhook_signature',
          'Invalid revenuecat webhook signature.',
        );
      }
      return JSON.parse(rawBody) as RevenueCatWebhookEvent;
    },
  };
}
