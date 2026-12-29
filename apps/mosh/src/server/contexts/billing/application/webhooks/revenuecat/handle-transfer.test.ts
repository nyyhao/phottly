import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { makeHandleTransfer } from './handle-transfer';
import { inMemorySubscriptions } from '../../testing/fakes';
import { buildSubscription } from '../../testing/subscription-fixture';
const previousOwner = '11111111-1111-4111-8111-111111111111' as UserId;
const newOwner = '22222222-2222-4222-8222-222222222222' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
describe('handleTransfer (RevenueCat TRANSFER)', () => {
  it('cancels the previous owner’s subscription row', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert(
      {} as never,
      buildSubscription(previousOwner, { provider: 'revenuecat', providerCustomerId: previousOwner }),
    );
    const handle = makeHandleTransfer({ uow: immediateUnitOfWork(), subscriptions, clock });
    await handle({ transferredFrom: [previousOwner], transferredTo: [newOwner] });
    expect(subscriptions.all()[0]).toMatchObject({ status: 'canceled', cancelAtPeriodEnd: false });
  });
  it('keeps the row when the same id appears in both lists', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert(
      {} as never,
      buildSubscription(previousOwner, {
        provider: 'revenuecat',
        providerCustomerId: previousOwner,
        status: 'active',
      }),
    );
    const handle = makeHandleTransfer({ uow: immediateUnitOfWork(), subscriptions, clock });
    await handle({ transferredFrom: [previousOwner], transferredTo: [previousOwner] });
    expect(subscriptions.all()[0]).toMatchObject({ status: 'active' });
  });
  it('ignores non-uuid ids', async () => {
    const subscriptions = inMemorySubscriptions();
    const handle = makeHandleTransfer({ uow: immediateUnitOfWork(), subscriptions, clock });
    await handle({ transferredFrom: ['anon-device'], transferredTo: [] });
    expect(subscriptions.all()).toEqual([]);
  });
});
