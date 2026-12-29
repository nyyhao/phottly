export const FEEDBACK_GIFT_CREDITS = 500;
export const FEEDBACK_GIFT_MIN_GENERATIONS = 3;
export const FEEDBACK_GIFT_MIN_MESSAGE = 20;
export const FEEDBACK_GIFT_MAX_MESSAGE = 2000;
export type FeedbackGiftStatus = {
  eligible: boolean;
  claimed: boolean;
  generationCount: number;
  requiredGenerations: number;
  rewardCredits: number;
};
