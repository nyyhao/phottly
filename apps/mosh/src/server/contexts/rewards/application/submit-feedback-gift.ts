import type { Actor, Clock, UnitOfWork } from '@/server/kernel/application/ports';
import {
  FEEDBACK_GIFT_CREDITS,
  FEEDBACK_GIFT_MIN_SUCCESSFUL_RUNS,
  parseFeedbackGiftSubmission,
} from '../domain/feedback-gift';
import type { FeedbackGiftSource } from '../domain/vocabulary';
import { rewardsErrors } from './errors';
import type { CreditsPort, EntitlementsPort, FeedbackGiftRepository, UsagePort } from './ports';
export type SubmitFeedbackGiftCommand = {
  readonly rating: number;
  readonly message: string;
  readonly improvement?: string | null;
  readonly source: FeedbackGiftSource;
};
export type SubmitFeedbackGiftResult = {
  readonly creditsAwarded: number;
  readonly balance: number;
};
export type SubmitFeedbackGiftDeps = {
  readonly uow: UnitOfWork;
  readonly feedbackGifts: FeedbackGiftRepository;
  readonly credits: CreditsPort;
  readonly entitlements: EntitlementsPort;
  readonly usage: UsagePort;
  readonly clock: Clock;
};
export const makeSubmitFeedbackGift =
  (deps: SubmitFeedbackGiftDeps) =>
  async (actor: Actor, command: SubmitFeedbackGiftCommand): Promise<SubmitFeedbackGiftResult> => {
    if (actor.kind !== 'user') throw rewardsErrors.actorNotUser();
    const userId = actor.userId;
    const submission = parseFeedbackGiftSubmission(command);
    const eligibility = await deps.entitlements.subscriptionEligibility(userId);
    if (!actor.isAdmin && !eligibility.hasActiveSubscription) throw rewardsErrors.feedbackSubscriptionRequired();
    const successfulRuns = await deps.usage.successfulRunCount(userId);
    if (!actor.isAdmin && successfulRuns < FEEDBACK_GIFT_MIN_SUCCESSFUL_RUNS) {
      throw rewardsErrors.feedbackNotEnoughRuns(successfulRuns, FEEDBACK_GIFT_MIN_SUCCESSFUL_RUNS);
    }
    return deps.uow.run(async (tx) => {
      const existing = await deps.feedbackGifts.get(userId, tx);
      if (existing) throw rewardsErrors.feedbackAlreadyClaimed();
      const grant = await deps.credits.grantReward(tx, {
        userId,
        amount: FEEDBACK_GIFT_CREDITS,
        reason: 'feedback_reward',
        reference: { type: 'feedback_gift', id: userId },
        idempotencyKey: `feedback_gift:${userId}`,
      });
      await deps.feedbackGifts.insert(tx, {
        userId,
        rating: submission.rating,
        message: submission.message,
        improvement: submission.improvement,
        credits: FEEDBACK_GIFT_CREDITS,
        planTier: actor.isAdmin && eligibility.planTier === null ? 'admin' : eligibility.planTier,
        source: command.source,
        successfulRunsAtClaim: successfulRuns,
        ledgerEntryId: grant.entryId,
        claimedAt: deps.clock.now(),
      });
      return { creditsAwarded: FEEDBACK_GIFT_CREDITS, balance: grant.balance };
    });
  };
