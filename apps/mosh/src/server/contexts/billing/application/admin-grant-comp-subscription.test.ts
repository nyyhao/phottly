import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeAdminGrantCompSubscription } from './admin-grant-comp-subscription';
import { inMemorySubscriptions } from './testing/fakes';
const target = '11111111-1111-4111-8111-111111111111' as UserId;
const admin: Actor = { kind: 'user', userId: '22222222-2222-4222-8222-222222222222' as UserId, isAdmin: true };
const nonAdmin: Actor = { kind: 'user', userId: target, isAdmin: false };
const clock = fixedClock('2026-09-16T12:00:00Z');
describe('adminGrantCompSubscription', () => {
  it('creates a manual comp with no provider identity, attributed to the admin', async () => {
    const subscriptions = inMemorySubscriptions();
    const grant = makeAdminGrantCompSubscription({
      uow: immediateUnitOfWork(),
      subscriptions,
      ids: sequentialIds(),
      clock,
    });
    const result = await grant(admin, {
      userId: target,
      planTier: 'maison',
      billingCycle: 'monthly',
      periodStart: new Date('2026-09-01T00:00:00Z'),
      periodEnd: new Date('2026-10-01T00:00:00Z'),
    });
    expect(result).toMatchObject({
      userId: target,
      provider: 'manual',
      providerSubscriptionId: null,
      providerCustomerId: null,
      store: null,
      planTier: 'maison',
      monthlyCredits: 140000,
      status: 'active',
      grantedBy: admin.kind === 'user' ? admin.userId : null,
    });
  });
  it('refuses a non-admin actor', async () => {
    const grant = makeAdminGrantCompSubscription({
      uow: immediateUnitOfWork(),
      subscriptions: inMemorySubscriptions(),
      ids: sequentialIds(),
      clock,
    });
    await expect(
      grant(nonAdmin, {
        userId: target,
        planTier: 'studio',
        billingCycle: 'monthly',
        periodStart: new Date(),
        periodEnd: new Date(),
      }),
    ).rejects.toMatchObject({ code: 'billing.admin_required' });
  });
  it('refuses a system actor', async () => {
    const grant = makeAdminGrantCompSubscription({
      uow: immediateUnitOfWork(),
      subscriptions: inMemorySubscriptions(),
      ids: sequentialIds(),
      clock,
    });
    await expect(
      grant(
        { kind: 'system', name: 'worker' },
        {
          userId: target,
          planTier: 'studio',
          billingCycle: 'monthly',
          periodStart: new Date(),
          periodEnd: new Date(),
        },
      ),
    ).rejects.toMatchObject({ code: 'billing.admin_required' });
  });
});
