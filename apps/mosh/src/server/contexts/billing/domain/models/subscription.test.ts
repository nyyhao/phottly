import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { isCurrentlyActive, selectBestActiveSubscription, type Subscription } from './subscription';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const now = new Date('2026-09-16T12:00:00Z');
function subscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 'sub-1',
    userId: owner,
    provider: 'stripe',
    providerSubscriptionId: 'stripe-sub-1',
    providerCustomerId: 'cus-1',
    providerProductId: 'price-1',
    grantedBy: null,
    store: 'stripe',
    planTier: 'studio',
    billingCycle: 'monthly',
    monthlyCredits: 10000,
    status: 'active',
    currentPeriodStart: new Date('2026-09-01T00:00:00Z'),
    currentPeriodEnd: new Date('2026-10-01T00:00:00Z'),
    cancelAtPeriodEnd: false,
    canceledAt: null,
    environment: 'production',
    originalTransactionId: null,
    createdAt: new Date('2026-08-01T00:00:00Z'),
    updatedAt: new Date('2026-08-01T00:00:00Z'),
    ...overrides,
  };
}
describe('isCurrentlyActive', () => {
  it('active with a future period end is active', () => {
    expect(isCurrentlyActive(subscription(), now)).toBe(true);
  });
  it('trialing counts as active', () => {
    expect(isCurrentlyActive(subscription({ status: 'trialing' }), now)).toBe(true);
  });
  it('canceled, past_due, unpaid and paused are not active regardless of period end', () => {
    for (const status of ['canceled', 'past_due', 'unpaid', 'paused'] as const) {
      expect(isCurrentlyActive(subscription({ status }), now)).toBe(false);
    }
  });
  it('active but past its period end is not active', () => {
    expect(isCurrentlyActive(subscription({ currentPeriodEnd: new Date('2026-09-01T00:00:01Z') }), now)).toBe(
      false,
    );
  });
});
describe('selectBestActiveSubscription', () => {
  it('null with no subscriptions, or none active', () => {
    expect(selectBestActiveSubscription([], now)).toBeNull();
    expect(selectBestActiveSubscription([subscription({ status: 'canceled' })], now)).toBeNull();
  });
  it('a non-cancelling subscription beats a cancelling one regardless of tier', () => {
    const cancelling = subscription({ id: 'a', planTier: 'maison', cancelAtPeriodEnd: true });
    const active = subscription({ id: 'b', planTier: 'studio', cancelAtPeriodEnd: false });
    expect(selectBestActiveSubscription([cancelling, active], now)?.id).toBe('b');
  });
  it('a higher tier beats a lower one when both are not cancelling', () => {
    const studio = subscription({ id: 'a', planTier: 'studio' });
    const maison = subscription({ id: 'b', planTier: 'maison' });
    expect(selectBestActiveSubscription([studio, maison], now)?.id).toBe('b');
  });
  it('a later period end breaks a tier tie', () => {
    const sooner = subscription({ id: 'a', currentPeriodEnd: new Date('2026-09-20T00:00:00Z') });
    const later = subscription({ id: 'b', currentPeriodEnd: new Date('2026-09-25T00:00:00Z') });
    expect(selectBestActiveSubscription([sooner, later], now)?.id).toBe('b');
  });
  it('a newer row breaks a remaining tie', () => {
    const older = subscription({ id: 'a', createdAt: new Date('2026-01-01T00:00:00Z') });
    const newer = subscription({ id: 'b', createdAt: new Date('2026-08-01T00:00:00Z') });
    expect(selectBestActiveSubscription([older, newer], now)?.id).toBe('b');
  });
});
