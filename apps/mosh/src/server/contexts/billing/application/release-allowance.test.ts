import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { makeReleaseAllowance } from './release-allowance';
import { makeTryUseAllowance } from './try-use-allowance';
import { inMemoryAllowanceUsage, inMemorySubscriptions } from './testing/fakes';
import { buildSubscription } from './testing/subscription-fixture';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const clock = fixedClock('2026-09-16T12:00:00Z');
const tx = {} as Transaction;
describe('releaseAllowance', () => {
  it('gives back one use, so a later claim can succeed again at the limit', async () => {
    const subscriptions = inMemorySubscriptions();
    await subscriptions.insert(tx, buildSubscription(owner, { planTier: 'maison', monthlyCredits: 140000 }));
    const allowanceUsage = inMemoryAllowanceUsage();
    const tryUseAllowance = makeTryUseAllowance({ subscriptions, allowanceUsage, clock });
    const releaseAllowance = makeReleaseAllowance({ allowanceUsage, clock });
    for (let i = 0; i < 28; i += 1) await tryUseAllowance(tx, owner, 'maison_regen');
    await expect(tryUseAllowance(tx, owner, 'maison_regen')).resolves.toBe(false);
    await releaseAllowance(tx, owner, 'maison_regen');
    expect(allowanceUsage.used(owner, 'maison_regen', '2026-09-01')).toBe(27);
    await expect(tryUseAllowance(tx, owner, 'maison_regen')).resolves.toBe(true);
  });
  it('never goes negative when released with nothing used', async () => {
    const allowanceUsage = inMemoryAllowanceUsage();
    const releaseAllowance = makeReleaseAllowance({ allowanceUsage, clock });
    await releaseAllowance(tx, owner, 'maison_regen');
    expect(allowanceUsage.used(owner, 'maison_regen', '2026-09-01')).toBe(0);
  });
});
