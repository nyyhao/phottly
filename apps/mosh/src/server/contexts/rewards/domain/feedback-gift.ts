import { invalidFeedback } from './errors';
export const FEEDBACK_GIFT_CREDITS = 500;
export const FEEDBACK_GIFT_MIN_SUCCESSFUL_RUNS = 3;
export const FEEDBACK_GIFT_MIN_MESSAGE_LENGTH = 20;
export const FEEDBACK_GIFT_MAX_MESSAGE_LENGTH = 2000;
export type FeedbackGiftSubmission = {
  readonly rating: number;
  readonly message: string;
  readonly improvement: string | null;
};
export function parseFeedbackGiftSubmission(input: {
  readonly rating: number;
  readonly message: string;
  readonly improvement?: string | null;
}): FeedbackGiftSubmission {
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    throw invalidFeedback('invalid_rating', 'Rating must be a whole number from 1 to 5.');
  }
  const message = input.message.trim();
  if (message.length < FEEDBACK_GIFT_MIN_MESSAGE_LENGTH) {
    throw invalidFeedback(
      'message_too_short',
      `Feedback must be at least ${FEEDBACK_GIFT_MIN_MESSAGE_LENGTH} characters.`,
    );
  }
  if (message.length > FEEDBACK_GIFT_MAX_MESSAGE_LENGTH) {
    throw invalidFeedback(
      'message_too_long',
      `Feedback must be at most ${FEEDBACK_GIFT_MAX_MESSAGE_LENGTH} characters.`,
    );
  }
  const improvement = input.improvement?.trim();
  return { rating: input.rating, message, improvement: improvement ? improvement : null };
}
