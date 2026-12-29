import { describe, expect, it, vi } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeBillingCreditsLedgerPort, makeBillingIdentityPort, makeBillingOpsNotifierPort } from './billing';
const userId = 'user-1' as UserId;
const tx = {} as never;
describe('makeBillingCreditsLedgerPort', () => {
  it('grant and clawBack put tx first, movement second, over credits own grant/clawBack', async () => {
    const grant = vi.fn().mockResolvedValue({ entryId: 'entry-1', balance: 100 });
    const clawBack = vi.fn().mockResolvedValue({ entryId: 'entry-2', balance: 50, clawedBack: 50 });
    const port = makeBillingCreditsLedgerPort({ grant, clawBack });
    const grantMovement = {
      userId,
      amount: 500,
      reason: 'purchase' as const,
      reference: { type: 'purchase' as const, id: 'purchase-1' },
      idempotencyKey: 'k1',
    };
    await port.grant(tx, grantMovement);
    expect(grant).toHaveBeenCalledWith(grantMovement, tx);
    const clawbackMovement = {
      userId,
      amount: 500,
      reference: { type: 'refund' as const, id: 'refund-1' },
      idempotencyKey: 'k2',
    };
    await port.clawBack(tx, clawbackMovement);
    expect(clawBack).toHaveBeenCalledWith(clawbackMovement, tx);
  });
});
describe('makeBillingIdentityPort', () => {
  it('passes accountCreatedAt straight through', () => {
    const accountCreatedAt = vi.fn();
    expect(makeBillingIdentityPort({ accountCreatedAt }).accountCreatedAt).toBe(accountCreatedAt);
  });
});
describe('makeBillingOpsNotifierPort', () => {
  it("folds each billing event kind into notifications' one billing_event shape", async () => {
    const notifyOps = vi.fn().mockResolvedValue(undefined);
    const port = makeBillingOpsNotifierPort({ notifyOps });
    await port.notifyOps({ kind: 'purchase', userId, credits: 500, priceUsd: 9.99, provider: 'stripe' });
    expect(notifyOps).toHaveBeenCalledWith({
      type: 'billing_event',
      userId,
      kind: 'purchase',
      summary: 'Purchased 500 credits via stripe for $9.99',
      amount: null,
    });
    notifyOps.mockClear();
    await port.notifyOps({
      kind: 'refund',
      userId,
      creditsClawedBack: 300,
      creditsRequested: 500,
      isDispute: true,
    });
    expect(notifyOps).toHaveBeenCalledWith({
      type: 'billing_event',
      userId,
      kind: 'refund',
      summary: 'Refunded 300/500 credits (dispute)',
      amount: null,
    });
  });
});
