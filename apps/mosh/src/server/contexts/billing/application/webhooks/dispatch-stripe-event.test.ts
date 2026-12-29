import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeHandleStripeEvent } from './dispatch-stripe-event';
import {
  fakeStripeGateway,
  inMemoryCreditsLedgerPort,
  inMemoryPurchases,
  inMemoryRefunds,
  inMemorySubscriptions,
  inMemoryWebhookEvents,
  recordingOpsNotifier,
} from '../testing/fakes';
import type { StripeWebhookEvent } from '../ports';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
function checkoutCompletedEvent(eventId = 'evt_1'): StripeWebhookEvent {
  return {
    eventId,
    eventType: 'checkout.session.completed',
    livemode: false,
    body: {
      kind: 'checkout_completed',
      data: {
        sessionId: 'cs_1',
        paid: true,
        customerId: 'cus_1',
        subscriptionId: null,
        paymentIntentId: 'pi_1',
        amountTotalMinor: 1999,
        currency: 'usd',
        metadata: { userId: owner, productType: 'credits', packId: 'credits-5000' },
      },
    },
  };
}
function setup() {
  const stripe = fakeStripeGateway();
  const webhookEvents = inMemoryWebhookEvents();
  const purchases = inMemoryPurchases();
  const subscriptions = inMemorySubscriptions();
  const refunds = inMemoryRefunds();
  const credits = inMemoryCreditsLedgerPort();
  const ops = recordingOpsNotifier();
  const handle = makeHandleStripeEvent({
    uow: immediateUnitOfWork(),
    stripe,
    webhookEvents,
    purchases,
    subscriptions,
    refunds,
    credits,
    ops,
    ids: sequentialIds(),
    clock,
  });
  return { handle, stripe, webhookEvents, purchases, credits, subscriptions };
}
describe('handleStripeEvent (dispatcher)', () => {
  it('verifies the signature, routes the event, and marks it processed', async () => {
    const { handle, webhookEvents, purchases } = setup();
    const raw = JSON.stringify(checkoutCompletedEvent());
    const result = await handle(raw, 'sig');
    expect(result).toEqual({ handled: true, duplicate: false });
    expect(purchases.all()).toHaveLength(1);
    await expect(webhookEvents.getStatus('stripe', 'evt_1')).resolves.toBe('processed');
  });
  it('rejects an invalid signature before ever claiming the event', async () => {
    const { handle, webhookEvents } = setup();
    await expect(handle('', null)).rejects.toMatchObject({ code: 'billing.invalid_webhook_signature' });
    await expect(webhookEvents.getStatus('stripe', 'evt_1')).resolves.toBeNull();
  });
  it('a redelivered event id is recognized as a duplicate and never reaches a handler', async () => {
    const { handle, purchases } = setup();
    const raw = JSON.stringify(checkoutCompletedEvent());
    await handle(raw, 'sig');
    const result = await handle(raw, 'sig');
    expect(result).toEqual({ handled: false, duplicate: true });
    expect(purchases.all()).toHaveLength(1);
  });
  it('an unhandled event type is claimed and marked processed without error', async () => {
    const { handle, webhookEvents } = setup();
    const raw = JSON.stringify({
      eventId: 'evt_ignored',
      eventType: 'payment_intent.succeeded',
      livemode: false,
      body: { kind: 'ignored' },
    });
    await expect(handle(raw, 'sig')).resolves.toEqual({ handled: true, duplicate: false });
    await expect(webhookEvents.getStatus('stripe', 'evt_ignored')).resolves.toBe('processed');
  });
  it('marks the event failed when its handler throws, so a Stripe retry is worth trying again', async () => {
    const { handle, webhookEvents, subscriptions } = setup();
    subscriptions.listByProviderCustomerId = async () => {
      throw new Error('boom');
    };
    const raw = JSON.stringify({
      eventId: 'evt_fail',
      eventType: 'charge.refunded',
      livemode: false,
      body: {
        kind: 'charge_refunded',
        data: {
          chargeId: 'ch_1',
          paymentIntentId: null,
          customerId: 'cus_1',
          amountRefundedMinor: 100,
          amountCapturedMinor: 100,
          currency: 'usd',
          refundId: 're_1',
        },
      },
    });
    await expect(handle(raw, 'sig')).rejects.toThrow('boom');
    await expect(webhookEvents.getStatus('stripe', 'evt_fail')).resolves.toBe('failed');
  });
});
