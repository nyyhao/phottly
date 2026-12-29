import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeHandleRevenueCatEvent } from './dispatch-revenuecat-event';
import {
  fakeRevenueCatGateway,
  inMemoryCreditsLedgerPort,
  inMemoryPurchases,
  inMemoryRefunds,
  inMemorySubscriptions,
  inMemoryWebhookEvents,
  recordingOpsNotifier,
} from '../testing/fakes';
import type { RevenueCatWebhookEvent } from '../ports';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
const AUTH = 'test-secret';
function consumablePurchaseEvent(eventId = 'evt_1'): RevenueCatWebhookEvent {
  return {
    eventId,
    eventType: 'NON_RENEWING_PURCHASE',
    livemode: true,
    body: {
      kind: 'consumable_purchase',
      data: {
        appUserId: owner,
        productId: 'studio_credits_6500',
        transactionId: 'txn_1',
        priceUsd: 19.99,
        currency: 'USD',
        store: 'APP_STORE',
        environment: 'PRODUCTION',
      },
    },
  };
}
function setup() {
  const revenueCat = fakeRevenueCatGateway();
  const webhookEvents = inMemoryWebhookEvents();
  const purchases = inMemoryPurchases();
  const subscriptions = inMemorySubscriptions();
  const refunds = inMemoryRefunds();
  const credits = inMemoryCreditsLedgerPort();
  const ops = recordingOpsNotifier();
  const handle = makeHandleRevenueCatEvent({
    uow: immediateUnitOfWork(),
    revenueCat,
    webhookEvents,
    purchases,
    subscriptions,
    refunds,
    credits,
    ops,
    ids: sequentialIds(),
    clock,
    allowSandbox: false,
  });
  return { handle, webhookEvents, purchases, credits };
}
describe('handleRevenueCatEvent (dispatcher)', () => {
  it('verifies the bearer secret, routes the event, and marks it processed', async () => {
    const { handle, webhookEvents, purchases } = setup();
    const raw = JSON.stringify(consumablePurchaseEvent());
    await expect(handle(raw, `Bearer ${AUTH}`)).resolves.toEqual({
      handled: true,
      duplicate: false,
      ignoredSandbox: false,
    });
    expect(purchases.all()).toHaveLength(1);
    await expect(webhookEvents.getStatus('revenuecat', 'evt_1')).resolves.toBe('processed');
  });
  it('rejects an invalid secret before ever claiming the event', async () => {
    const { handle, webhookEvents } = setup();
    await expect(handle('', 'Bearer wrong')).rejects.toMatchObject({ code: 'billing.invalid_webhook_signature' });
    await expect(webhookEvents.getStatus('revenuecat', 'evt_1')).resolves.toBeNull();
  });
  it('a redelivered event id is recognized as a duplicate', async () => {
    const { handle, purchases } = setup();
    const raw = JSON.stringify(consumablePurchaseEvent());
    await handle(raw, `Bearer ${AUTH}`);
    await expect(handle(raw, `Bearer ${AUTH}`)).resolves.toEqual({
      handled: false,
      duplicate: true,
      ignoredSandbox: false,
    });
    expect(purchases.all()).toHaveLength(1);
  });
  it('drops a sandbox event before claiming it, when sandbox is not allowed', async () => {
    const revenueCat = { verifyWebhookEvent: () => null };
    const handle = makeHandleRevenueCatEvent({
      uow: immediateUnitOfWork(),
      revenueCat,
      webhookEvents: inMemoryWebhookEvents(),
      purchases: inMemoryPurchases(),
      subscriptions: inMemorySubscriptions(),
      refunds: inMemoryRefunds(),
      credits: inMemoryCreditsLedgerPort(),
      ops: recordingOpsNotifier(),
      ids: sequentialIds(),
      clock,
      allowSandbox: false,
    });
    await expect(handle('{}', `Bearer ${AUTH}`)).resolves.toEqual({
      handled: false,
      duplicate: false,
      ignoredSandbox: true,
    });
  });
  it('marks the event failed when its handler throws, so RevenueCat’s retry is worth trying again', async () => {
    const revenueCat = fakeRevenueCatGateway();
    const webhookEvents = inMemoryWebhookEvents();
    const credits = inMemoryCreditsLedgerPort();
    credits.grant = async () => {
      throw new Error('boom');
    };
    const handle = makeHandleRevenueCatEvent({
      uow: immediateUnitOfWork(),
      revenueCat,
      webhookEvents,
      purchases: inMemoryPurchases(),
      subscriptions: inMemorySubscriptions(),
      refunds: inMemoryRefunds(),
      credits,
      ops: recordingOpsNotifier(),
      ids: sequentialIds(),
      clock,
      allowSandbox: false,
    });
    const raw = JSON.stringify(consumablePurchaseEvent('evt_fail'));
    await expect(handle(raw, `Bearer ${AUTH}`)).rejects.toThrow('boom');
    await expect(webhookEvents.getStatus('revenuecat', 'evt_fail')).resolves.toBe('failed');
  });
});
