import type { Actor, Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import { nextStreakDay, rewardForStreakDay } from '../domain/streak-ladder';
import { rewardsErrors } from './errors';
import type { CreditsPort, EntitlementsPort, StreakClaimRepository, StreakRepository } from './ports';
export type ClaimDailyStreakResult = {
  readonly streakDay: number;
  readonly creditsAwarded: number;
  readonly currentStreak: number;
  readonly longestStreak: number;
  readonly balance: number;
};
export type ClaimDailyStreakDeps = {
  readonly uow: UnitOfWork;
  readonly streaks: StreakRepository;
  readonly streakClaims: StreakClaimRepository;
  readonly credits: CreditsPort;
  readonly entitlements: EntitlementsPort;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeClaimDailyStreak =
  (deps: ClaimDailyStreakDeps) =>
  async (actor: Actor): Promise<ClaimDailyStreakResult> => {
    if (actor.kind !== 'user') throw rewardsErrors.actorNotUser();
    const userId = actor.userId;
    const eligibility = await deps.entitlements.subscriptionEligibility(userId);
    const eligible = actor.isAdmin || eligibility.hasActiveSubscription;
    if (!eligible) throw rewardsErrors.streakSubscriptionRequired();
    return deps.uow.run(async (tx) => {
      const record = await deps.streaks.lockForUpdate(tx, userId);
      const today = isoDate(deps.clock.now());
      if (record.lastClaimedOn === today) throw rewardsErrors.alreadyClaimedToday();
      const streakDay = nextStreakDay(record, today);
      const creditsAwarded = rewardForStreakDay(streakDay);
      const claimId = deps.ids.newId();
      const grant = await deps.credits.grantReward(tx, {
        userId,
        amount: creditsAwarded,
        reason: 'streak_reward',
        reference: { type: 'streak_claim', id: claimId },
        idempotencyKey: `streak_claim:${userId}:${today}`,
      });
      await deps.streakClaims.insert(tx, {
        id: claimId,
        userId,
        claimedOn: today,
        streakDay,
        credits: creditsAwarded,
        ledgerEntryId: grant.entryId,
        claimedAt: deps.clock.now(),
      });
      const longestStreak = Math.max(record.longestStreak, streakDay);
      await deps.streaks.save(tx, {
        userId,
        currentStreak: streakDay,
        longestStreak,
        lastClaimedOn: today,
        updatedAt: deps.clock.now(),
      });
      return { streakDay, creditsAwarded, currentStreak: streakDay, longestStreak, balance: grant.balance };
    });
  };
function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
