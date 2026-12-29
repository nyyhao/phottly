import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeRewardsCreditsPort, makeRewardsEntitlementsPort, makeRewardsUsagePort } from './rewards';
const userId = 'user-1' as UserId;
const admin = 'admin-1' as UserId;
const tx = {} as never;
describe('makeRewardsCreditsPort', () => {
  it('grantReward calls credits.grant with tx first, movement second', async () => {
    const grant = vi.fn().mockResolvedValue({ entryId: 'entry-1', balance: 100 });
    const port = makeRewardsCreditsPort({ grant, adjust: vi.fn() });
    const movement = {
      userId,
      amount: 100,
      reason: 'streak_reward' as const,
      reference: { type: 'streak_claim' as const, id: 'claim-1' },
      idempotencyKey: 'k1',
    };
    await port.grantReward(tx, movement);
    expect(grant).toHaveBeenCalledWith(movement, tx);
  });
  it('reclaimReward negates the amount and adjusts as an admin acting on their own account', async () => {
    const adjust = vi.fn().mockResolvedValue({ entryId: 'entry-2', balance: 0 });
    const port = makeRewardsCreditsPort({ grant: vi.fn(), adjust });
    await port.reclaimReward(admin, tx, {
      userId: admin,
      amount: 500,
      note: 'Feedback gift reset',
      idempotencyKey: 'k2',
    });
    expect(adjust).toHaveBeenCalledWith(
      { kind: 'user', userId: admin, isAdmin: true } satisfies Actor,
      { userId: admin, delta: -500, note: 'Feedback gift reset', idempotencyKey: 'k2' },
      tx,
    );
  });
});
describe('makeRewardsEntitlementsPort', () => {
  it('narrows billing entitlements down to hasActiveSubscription and planTier', async () => {
    const getEntitlements = vi.fn().mockResolvedValue({
      hasActiveSubscription: true,
      planTier: 'atelier',
      modes: new Set(),
      allowances: new Set(),
    });
    const port = makeRewardsEntitlementsPort({ getEntitlements });
    await expect(port.subscriptionEligibility(userId)).resolves.toEqual({
      hasActiveSubscription: true,
      planTier: 'atelier',
    });
  });
});
describe('makeRewardsUsagePort', () => {
  it('passes successfulRunCount straight through', () => {
    const successfulRunCount = vi.fn();
    expect(makeRewardsUsagePort({ successfulRunCount }).successfulRunCount).toBe(successfulRunCount);
  });
});
