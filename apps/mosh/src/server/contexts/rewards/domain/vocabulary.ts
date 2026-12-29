export const FEEDBACK_GIFT_SOURCES = ['web', 'mobile'] as const;
export type FeedbackGiftSource = (typeof FEEDBACK_GIFT_SOURCES)[number];
