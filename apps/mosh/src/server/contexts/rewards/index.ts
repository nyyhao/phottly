export {
  makeClaimDailyStreak,
  type ClaimDailyStreakDeps,
  type ClaimDailyStreakResult,
} from './application/claim-daily-streak';
export { rewardsErrors } from './application/errors';
export {
  makeGetFeedbackGiftStatus,
  type FeedbackGiftStatus,
  type GetFeedbackGiftStatusDeps,
} from './application/get-feedback-gift-status';
export { makeGetStreak, type GetStreakDeps, type StreakSummary } from './application/get-streak';
export type {
  CreditsPort,
  EntitlementsPort,
  FeedbackGiftRecord,
  FeedbackGiftRepository,
  GrantRewardMovement,
  ReclaimRewardMovement,
  RewardReason,
  StreakClaimRecord,
  StreakClaimRepository,
  StreakRecord,
  StreakRepository,
  SubscriptionEligibility,
  UsagePort,
} from './application/ports';
export {
  makeResetFeedbackGift,
  type ResetFeedbackGiftDeps,
  type ResetFeedbackGiftResult,
} from './application/reset-feedback-gift';
export {
  makeSubmitFeedbackGift,
  type SubmitFeedbackGiftCommand,
  type SubmitFeedbackGiftDeps,
  type SubmitFeedbackGiftResult,
} from './application/submit-feedback-gift';
export { invalidFeedback } from './domain/errors';
export {
  FEEDBACK_GIFT_CREDITS,
  FEEDBACK_GIFT_MAX_MESSAGE_LENGTH,
  FEEDBACK_GIFT_MIN_MESSAGE_LENGTH,
  FEEDBACK_GIFT_MIN_SUCCESSFUL_RUNS,
} from './domain/feedback-gift';
export { nextStreakDay, rewardForStreakDay } from './domain/streak-ladder';
export { FEEDBACK_GIFT_SOURCES, type FeedbackGiftSource } from './domain/vocabulary';
