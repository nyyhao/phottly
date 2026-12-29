import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { makeHandleInvoicePaymentFailed } from './handle-invoice-payment-failed';
import { inMemorySubscriptions, recordingOpsNotifier } from '../../testing/fakes';
import { buildSubscription } from '../../testing/subscription-fixture';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
describe('handleInvoicePaymentFailed (Stripe)', () => {
  it('moves the subscription to past_due and notifies ops', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert({} as never, buildSubscription(owner, { providerSubscriptionId: 'sub_1' }));
    const ops = recordingOpsNotifier();
    const handle = makeHandleInvoicePaymentFailed({ uow: immediateUnitOfWork(), subscriptions, ops });
    await handle({ subscriptionId: 'sub_1' });
    expect(subscriptions.all()[0]).toMatchObject({ status: 'past_due' });
    expect(ops.events).toEqual([{ kind: 'billing_issue', userId: owner, provider: 'stripe' }]);
  });
  it('ignores an invoice with no subscription id', async () => {
    const subscriptions = inMemorySubscriptions();
    const ops = recordingOpsNotifier();
    const handle = makeHandleInvoicePaymentFailed({ uow: immediateUnitOfWork(), subscriptions, ops });
    await handle({ subscriptionId: null });
    expect(ops.events).toEqual([]);
  });
  it('is a no-op for an unknown subscription', async () => {
    const subscriptions = inMemorySubscriptions();
    const ops = recordingOpsNotifier();
    const handle = makeHandleInvoicePaymentFailed({ uow: immediateUnitOfWork(), subscriptions, ops });
    await handle({ subscriptionId: 'sub_unknown' });
    expect(ops.events).toEqual([]);
  });
});
