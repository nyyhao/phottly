import { z } from 'zod';
const FEEDBACK_GIFT_SOURCES = ['web', 'mobile'] as const;
export const feedbackGiftSourceSchema = z.enum(FEEDBACK_GIFT_SOURCES);
const FEEDBACK_GIFT_MIN_MESSAGE_LENGTH = 20;
const FEEDBACK_GIFT_MAX_MESSAGE_LENGTH = 2000;
const isoDate = z.iso.date();
export const streakSummaryResponse = z.object({
  currentStreak: z.number().int(),
  longestStreak: z.number().int(),
  lastClaimedOn: isoDate.nullable(),
  claimedToday: z.boolean(),
  eligible: z.boolean(),
  canClaimToday: z.boolean(),
  nextRewardCredits: z.number(),
  totalEarnedCredits: z.number(),
});
export type StreakSummaryResponse = z.infer<typeof streakSummaryResponse>;
export const claimDailyStreakResponse = z.object({
  streakDay: z.number().int(),
  creditsAwarded: z.number(),
  currentStreak: z.number().int(),
  longestStreak: z.number().int(),
  balance: z.number(),
});
export type ClaimDailyStreakResponse = z.infer<typeof claimDailyStreakResponse>;
export const feedbackGiftStatusResponse = z.object({
  claimed: z.boolean(),
  eligible: z.boolean(),
  successfulRuns: z.number().int(),
  requiredRuns: z.number().int(),
  rewardCredits: z.number(),
});
export type FeedbackGiftStatusResponse = z.infer<typeof feedbackGiftStatusResponse>;
export const submitFeedbackGiftRequest = z.object({
  rating: z.number().int().min(1).max(5),
  message: z.string().min(FEEDBACK_GIFT_MIN_MESSAGE_LENGTH).max(FEEDBACK_GIFT_MAX_MESSAGE_LENGTH),
  improvement: z.string().nullable().optional(),
  source: feedbackGiftSourceSchema,
});
export type SubmitFeedbackGiftRequest = z.infer<typeof submitFeedbackGiftRequest>;
export const submitFeedbackGiftResponse = z.object({ creditsAwarded: z.number(), balance: z.number() });
export type SubmitFeedbackGiftResponse = z.infer<typeof submitFeedbackGiftResponse>;
export const resetFeedbackGiftResponse = z.object({ creditsReclaimed: z.number() });
export type ResetFeedbackGiftResponse = z.infer<typeof resetFeedbackGiftResponse>;
