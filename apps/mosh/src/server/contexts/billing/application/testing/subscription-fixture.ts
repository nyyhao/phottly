import type { UserId } from '@/server/kernel/domain/brand';
import type { Subscription } from '../../domain/models/subscription';
export function buildSubscription(userId: UserId, overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 'sub-1',
    userId,
    provider: 'stripe',
    providerSubscriptionId: 'stripe-sub-1',
    providerCustomerId: 'cus-1',
    providerProductId: 'price-1',
    grantedBy: null,
    store: 'stripe',
    planTier: 'atelier',
    billingCycle: 'monthly',
    monthlyCredits: 30000,
    status: 'active',
    currentPeriodStart: new Date('2026-09-01T00:00:00Z'),
    currentPeriodEnd: new Date('2026-10-01T00:00:00Z'),
    cancelAtPeriodEnd: false,
    canceledAt: null,
    environment: 'production',
    originalTransactionId: null,
    createdAt: new Date('2026-09-01T00:00:00Z'),
    updatedAt: new Date('2026-09-01T00:00:00Z'),
    ...overrides,
  };
}
