import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeHandleConsumablePurchase } from './handle-consumable-purchase';
import { inMemoryCreditsLedgerPort, inMemoryPurchases, recordingOpsNotifier } from '../../testing/fakes';
import type { RevenueCatConsumablePurchase } from '../../ports';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
function payload(overrides: Partial<RevenueCatConsumablePurchase> = {}): RevenueCatConsumablePurchase {
  return {
    appUserId: owner,
    productId: 'studio_credits_6500',
    transactionId: 'txn_1',
    priceUsd: 19.99,
    currency: 'USD',
    store: 'APP_STORE',
    environment: 'PRODUCTION',
    ...overrides,
  };
}
function setup() {
  const purchases = inMemoryPurchases();
  const credits = inMemoryCreditsLedgerPort();
  const ops = recordingOpsNotifier();
  const handle = makeHandleConsumablePurchase({
    uow: immediateUnitOfWork(),
    purchases,
    credits,
    ops,
    ids: sequentialIds(),
    clock,
  });
  return { handle, purchases, credits, ops };
}
describe('handleConsumablePurchase (RevenueCat NON_RENEWING_PURCHASE)', () => {
  it('grants the pack’s credits, tolerating the store’s product id namespacing', async () => {
    const { handle, purchases, credits, ops } = setup();
    await handle(payload({ productId: 'prefix.studio_credits_6500' }));
    expect(credits.balances.get(owner)).toBe(6500);
    expect(purchases.all()[0]).toMatchObject({ provider: 'revenuecat', packId: 'credits-6500', credits: 6500 });
    expect(ops.events).toEqual([
      { kind: 'purchase', userId: owner, credits: 6500, priceUsd: 19.99, provider: 'revenuecat' },
    ]);
  });
  it('ignores a non-uuid app_user_id (an anonymous device, not a signed-in user)', async () => {
    const { handle, purchases } = setup();
    await handle(payload({ appUserId: 'anon-device-123' }));
    expect(purchases.all()).toEqual([]);
  });
  it('ignores an unknown product', async () => {
    const { handle, purchases } = setup();
    await handle(payload({ productId: 'unknown_product' }));
    expect(purchases.all()).toEqual([]);
  });
  it('is idempotent: redelivering the same transaction grants nothing twice', async () => {
    const { handle, credits } = setup();
    await handle(payload());
    await handle(payload());
    expect(credits.balances.get(owner)).toBe(6500);
  });
});
