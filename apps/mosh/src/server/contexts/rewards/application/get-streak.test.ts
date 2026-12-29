import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { makeGetStreak } from './get-streak';
import { fakeEntitlements, inMemoryStreakClaims, inMemoryStreaks } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const clock = fixedClock('2026-09-16T12:00:00Z');
describe('getStreak', () => {
  it('a never-claimed account is eligible, day 1 next, not claimed today', async () => {
    const streaks = inMemoryStreaks();
    const getStreak = makeGetStreak({
      streaks,
      streakClaims: inMemoryStreakClaims(),
      entitlements: fakeEntitlements(new Map([[owner, { hasActiveSubscription: true, planTier: 'atelier' }]])),
      clock,
    });
    await expect(getStreak(ownerActor)).resolves.toEqual({
      currentStreak: 0,
      longestStreak: 0,
      lastClaimedOn: null,
      claimedToday: false,
      eligible: true,
      canClaimToday: true,
      nextRewardCredits: 25,
      totalEarnedCredits: 0,
    });
  });
  it('is not eligible without an active subscription, unless admin', async () => {
    const streaks = inMemoryStreaks();
    const getStreak = makeGetStreak({
      streaks,
      streakClaims: inMemoryStreakClaims(),
      entitlements: fakeEntitlements(),
      clock,
    });
    await expect(getStreak(ownerActor)).resolves.toMatchObject({ eligible: false, canClaimToday: false });
    const admin: Actor = { kind: 'user', userId: owner, isAdmin: true };
    await expect(getStreak(admin)).resolves.toMatchObject({ eligible: true, canClaimToday: true });
  });
  it('claimed today: canClaimToday is false even though eligible', async () => {
    const streaks = inMemoryStreaks();
    streaks.seed({
      userId: owner,
      currentStreak: 3,
      longestStreak: 5,
      lastClaimedOn: '2026-09-16',
      updatedAt: clock.now(),
    });
    const getStreak = makeGetStreak({
      streaks,
      streakClaims: inMemoryStreakClaims(),
      entitlements: fakeEntitlements(new Map([[owner, { hasActiveSubscription: true, planTier: 'atelier' }]])),
      clock,
    });
    const summary = await getStreak(ownerActor);
    expect(summary).toMatchObject({
      claimedToday: true,
      canClaimToday: false,
      currentStreak: 3,
      longestStreak: 5,
    });
    expect(summary.nextRewardCredits).toBe(75);
  });
  it('a missed day previews a reset to day 1, not a continuation', async () => {
    const streaks = inMemoryStreaks();
    streaks.seed({
      userId: owner,
      currentStreak: 5,
      longestStreak: 5,
      lastClaimedOn: '2026-09-10',
      updatedAt: clock.now(),
    });
    const getStreak = makeGetStreak({
      streaks,
      streakClaims: inMemoryStreakClaims(),
      entitlements: fakeEntitlements(new Map([[owner, { hasActiveSubscription: true, planTier: 'atelier' }]])),
      clock,
    });
    await expect(getStreak(ownerActor)).resolves.toMatchObject({ nextRewardCredits: 25 });
  });
  it('refuses a system actor', async () => {
    const getStreak = makeGetStreak({
      streaks: inMemoryStreaks(),
      streakClaims: inMemoryStreakClaims(),
      entitlements: fakeEntitlements(),
      clock,
    });
    await expect(getStreak({ kind: 'system', name: 'worker' })).rejects.toMatchObject({
      code: 'rewards.actor_not_user',
    });
  });
});
