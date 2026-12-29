import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { makeTryUseAllowance } from './try-use-allowance';
import { inMemoryAllowanceUsage, inMemorySubscriptions } from './testing/fakes';
import { buildSubscription } from './testing/subscription-fixture';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
const tx = {} as Transaction;
describe('tryUseAllowance', () => {
  it('an account with no active subscription gets false', async () => {
    const tryUseAllowance = makeTryUseAllowance({
      subscriptions: inMemorySubscriptions(),
      allowanceUsage: inMemoryAllowanceUsage(),
      clock,
    });
    await expect(tryUseAllowance(tx, owner, 'maison_regen')).resolves.toBe(false);
  });
  it('a plan that does not grant the allowance gets false, without touching usage', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert(tx, buildSubscription(owner, { planTier: 'atelier' }));
    const allowanceUsage = inMemoryAllowanceUsage();
    const tryUseAllowance = makeTryUseAllowance({ subscriptions, allowanceUsage, clock });
    await expect(tryUseAllowance(tx, owner, 'maison_regen')).resolves.toBe(false);
    expect(allowanceUsage.used(owner, 'maison_regen', '2026-09-01')).toBe(0);
  });
  it('a maison plan may use the allowance up to its monthly limit (28), then refuses', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert(tx, buildSubscription(owner, { planTier: 'maison', monthlyCredits: 140000 }));
    const allowanceUsage = inMemoryAllowanceUsage();
    const tryUseAllowance = makeTryUseAllowance({ subscriptions, allowanceUsage, clock });
    for (let i = 0; i < 28; i += 1) {
      await expect(tryUseAllowance(tx, owner, 'maison_regen')).resolves.toBe(true);
    }
    await expect(tryUseAllowance(tx, owner, 'maison_regen')).resolves.toBe(false);
    expect(allowanceUsage.used(owner, 'maison_regen', '2026-09-01')).toBe(28);
  });
  it('keys usage by the UTC calendar month', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert(tx, buildSubscription(owner, { planTier: 'maison', monthlyCredits: 140000 }));
    const allowanceUsage = inMemoryAllowanceUsage();
    const tryUseAllowance = makeTryUseAllowance({
      subscriptions,
      allowanceUsage,
      clock: fixedClock('2026-09-30T23:59:59Z'),
    });
    await tryUseAllowance(tx, owner, 'maison_regen');
    expect(allowanceUsage.used(owner, 'maison_regen', '2026-09-01')).toBe(1);
    expect(allowanceUsage.used(owner, 'maison_regen', '2026-10-01')).toBe(0);
  });
});
