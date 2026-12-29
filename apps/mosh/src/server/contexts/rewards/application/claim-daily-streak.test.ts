import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeClaimDailyStreak } from './claim-daily-streak';
import { fakeEntitlements, inMemoryCreditsPort, inMemoryStreakClaims, inMemoryStreaks } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const eligibleOwner = fakeEntitlements(new Map([[owner, { hasActiveSubscription: true, planTier: 'atelier' }]]));
function setup(entitlements = eligibleOwner) {
  const streaks = inMemoryStreaks();
  const streakClaims = inMemoryStreakClaims();
  const credits = inMemoryCreditsPort();
  const clock = fixedClock('2026-09-16T12:00:00Z');
  const claim = makeClaimDailyStreak({
    uow: immediateUnitOfWork(),
    streaks,
    streakClaims,
    credits,
    entitlements,
    clock,
    ids: sequentialIds(),
  });
  return { claim, streaks, streakClaims, credits, clock };
}
describe('claimDailyStreak', () => {
  it('a first-ever claim is day 1, 25 credits, and grants through the credits port', async () => {
    const { claim, credits } = setup();
    const result = await claim(ownerActor);
    expect(result).toEqual({ streakDay: 1, creditsAwarded: 25, currentStreak: 1, longestStreak: 1, balance: 25 });
    expect(credits.balances.get(owner)).toBe(25);
  });
  it('records the claim and the new streak state', async () => {
    const { claim, streaks, streakClaims } = setup();
    await claim(ownerActor);
    await expect(streaks.get(owner)).resolves.toMatchObject({
      currentStreak: 1,
      longestStreak: 1,
      lastClaimedOn: '2026-09-16',
    });
    expect(streakClaims.all()).toMatchObject([
      { userId: owner, claimedOn: '2026-09-16', streakDay: 1, credits: 25 },
    ]);
  });
  it('a second claim the following day continues the streak up the ladder', async () => {
    const { claim, clock } = setup();
    await claim(ownerActor);
    clock.advance(24 * 60 * 60 * 1000);
    const result = await claim(ownerActor);
    expect(result).toMatchObject({ streakDay: 2, creditsAwarded: 40, currentStreak: 2, longestStreak: 2 });
  });
  it('missing a day resets the streak to day 1 but keeps the longest streak', async () => {
    const { claim, clock, streaks } = setup();
    await claim(ownerActor);
    clock.advance(24 * 60 * 60 * 1000);
    await claim(ownerActor);
    clock.advance(3 * 24 * 60 * 60 * 1000);
    const result = await claim(ownerActor);
    expect(result).toMatchObject({ streakDay: 1, creditsAwarded: 25, currentStreak: 1, longestStreak: 2 });
    await expect(streaks.get(owner)).resolves.toMatchObject({ currentStreak: 1, longestStreak: 2 });
  });
  it('refuses a second claim on the same day', async () => {
    const { claim } = setup();
    await claim(ownerActor);
    await expect(claim(ownerActor)).rejects.toMatchObject({
      kind: 'conflict',
      code: 'rewards.already_claimed_today',
    });
  });
  it('refuses an account with no active subscription and no admin role', async () => {
    const { claim } = setup(fakeEntitlements());
    await expect(claim(ownerActor)).rejects.toMatchObject({ code: 'rewards.subscription_required' });
  });
  it('an admin may claim without a subscription', async () => {
    const { claim } = setup(fakeEntitlements());
    const admin: Actor = { kind: 'user', userId: owner, isAdmin: true };
    await expect(claim(admin)).resolves.toMatchObject({ streakDay: 1 });
  });
  it('refuses a system actor', async () => {
    const { claim } = setup();
    await expect(claim({ kind: 'system', name: 'worker' })).rejects.toMatchObject({
      code: 'rewards.actor_not_user',
    });
  });
});
