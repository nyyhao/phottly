import type { Actor, Clock } from '@/server/kernel/application/ports';
import { nextStreakDay, rewardForStreakDay } from '../domain/streak-ladder';
import { rewardsErrors } from './errors';
import type { EntitlementsPort, StreakClaimRepository, StreakRepository } from './ports';
export type StreakSummary = {
  readonly currentStreak: number;
  readonly longestStreak: number;
  readonly lastClaimedOn: string | null;
  readonly claimedToday: boolean;
  readonly eligible: boolean;
  readonly canClaimToday: boolean;
  readonly nextRewardCredits: number;
  readonly totalEarnedCredits: number;
};
export type GetStreakDeps = {
  readonly streaks: StreakRepository;
  readonly streakClaims: StreakClaimRepository;
  readonly entitlements: EntitlementsPort;
  readonly clock: Clock;
};
export const makeGetStreak =
  (deps: GetStreakDeps) =>
  async (actor: Actor): Promise<StreakSummary> => {
    if (actor.kind !== 'user') throw rewardsErrors.actorNotUser();
    const [record, eligibility, totalEarnedCredits] = await Promise.all([
      deps.streaks.get(actor.userId),
      deps.entitlements.subscriptionEligibility(actor.userId),
      deps.streakClaims.sumCredits(actor.userId),
    ]);
    const eligible = actor.isAdmin || eligibility.hasActiveSubscription;
    const today = isoDate(deps.clock.now());
    const state = { currentStreak: record?.currentStreak ?? 0, lastClaimedOn: record?.lastClaimedOn ?? null };
    const claimedToday = state.lastClaimedOn === today;
    const previewOn = claimedToday ? isoDate(addDays(deps.clock.now(), 1)) : today;
    return {
      currentStreak: state.currentStreak,
      longestStreak: record?.longestStreak ?? 0,
      lastClaimedOn: state.lastClaimedOn,
      claimedToday,
      eligible,
      canClaimToday: eligible && !claimedToday,
      nextRewardCredits: rewardForStreakDay(nextStreakDay(state, previewOn)),
      totalEarnedCredits,
    };
  };
function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}
