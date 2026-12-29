import type { Actor } from '@/server/kernel/application/ports';
import { FEEDBACK_GIFT_CREDITS, FEEDBACK_GIFT_MIN_SUCCESSFUL_RUNS } from '../domain/feedback-gift';
import { rewardsErrors } from './errors';
import type { EntitlementsPort, FeedbackGiftRepository, UsagePort } from './ports';
export type FeedbackGiftStatus = {
  readonly claimed: boolean;
  readonly eligible: boolean;
  readonly successfulRuns: number;
  readonly requiredRuns: number;
  readonly rewardCredits: number;
};
export type GetFeedbackGiftStatusDeps = {
  readonly feedbackGifts: FeedbackGiftRepository;
  readonly entitlements: EntitlementsPort;
  readonly usage: UsagePort;
};
export const makeGetFeedbackGiftStatus =
  (deps: GetFeedbackGiftStatusDeps) =>
  async (actor: Actor): Promise<FeedbackGiftStatus> => {
    if (actor.kind !== 'user') throw rewardsErrors.actorNotUser();
    const [claim, eligibility, successfulRuns] = await Promise.all([
      deps.feedbackGifts.get(actor.userId),
      deps.entitlements.subscriptionEligibility(actor.userId),
      deps.usage.successfulRunCount(actor.userId),
    ]);
    return {
      claimed: claim !== null,
      eligible: actor.isAdmin || eligibility.hasActiveSubscription,
      successfulRuns,
      requiredRuns: FEEDBACK_GIFT_MIN_SUCCESSFUL_RUNS,
      rewardCredits: FEEDBACK_GIFT_CREDITS,
    };
  };
