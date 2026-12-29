import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { dueSubscriptionGrants } from './subscription-grants';
import type { Subscription } from './subscription';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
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
describe('dueSubscriptionGrants', () => {
  it('a monthly plan just started is due exactly one grant', () => {
    const grants = dueSubscriptionGrants(subscription(), new Date('2026-09-05T00:00:00Z'));
    expect(grants).toHaveLength(1);
    expect(grants[0]).toMatchObject({
      grantKey: 'subscription:stripe:stripe-sub-1:2026-09-01T00:00:00.000Z',
      credits: 30000,
    });
  });
  it('an inactive subscription is due nothing', () => {
    expect(dueSubscriptionGrants(subscription({ status: 'canceled' }), new Date('2026-09-05T00:00:00Z'))).toEqual(
      [],
    );
  });
  it('a yearly plan accrues one grant per whole elapsed month, up to twelve', () => {
    const yearly = subscription({
      billingCycle: 'yearly',
      monthlyCredits: 30000,
      currentPeriodStart: new Date('2026-01-01T00:00:00Z'),
      currentPeriodEnd: new Date('2027-01-01T00:00:00Z'),
    });
    expect(dueSubscriptionGrants(yearly, new Date('2026-01-15T00:00:00Z'))).toHaveLength(1);
    expect(dueSubscriptionGrants(yearly, new Date('2026-06-15T00:00:00Z'))).toHaveLength(6);
    expect(dueSubscriptionGrants(yearly, new Date('2026-12-31T23:59:59Z'))).toHaveLength(12);
    expect(dueSubscriptionGrants(yearly, new Date('2027-06-01T00:00:00Z'))).toEqual([]);
  });
  it('every yearly grant key is distinct and each period is one month wide', () => {
    const yearly = subscription({
      billingCycle: 'yearly',
      currentPeriodStart: new Date('2026-01-31T00:00:00Z'),
      currentPeriodEnd: new Date('2027-01-31T00:00:00Z'),
    });
    const grants = dueSubscriptionGrants(yearly, new Date('2026-12-31T23:59:59Z'));
    const keys = new Set(grants.map((grant) => grant.grantKey));
    expect(keys.size).toBe(grants.length);
    expect(grants[1]!.periodStart.toISOString()).toBe('2026-02-28T00:00:00.000Z');
  });
  it('a manual comp with no provider id keys grants off its own row id', () => {
    const manual = subscription({ provider: 'manual', providerSubscriptionId: null, id: 'manual-comp-1' });
    const grants = dueSubscriptionGrants(manual, new Date('2026-09-05T00:00:00Z'));
    expect(grants[0]!.grantKey).toBe('subscription:manual:manual-comp-1:2026-09-01T00:00:00.000Z');
  });
});
