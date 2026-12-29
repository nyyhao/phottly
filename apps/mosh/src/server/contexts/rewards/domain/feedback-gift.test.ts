import { describe, expect, it } from 'vitest';
import { parseFeedbackGiftSubmission } from './feedback-gift';
const valid = { rating: 5, message: 'This is a genuinely long piece of feedback about the product.' };
describe('parseFeedbackGiftSubmission', () => {
  it('trims the message and improvement', () => {
    const parsed = parseFeedbackGiftSubmission({
      ...valid,
      message: `  ${valid.message}  `,
      improvement: '  faster renders  ',
    });
    expect(parsed.message).toBe(valid.message);
    expect(parsed.improvement).toBe('faster renders');
  });
  it('null improvement stays null; blank improvement becomes null', () => {
    expect(parseFeedbackGiftSubmission(valid).improvement).toBeNull();
    expect(parseFeedbackGiftSubmission({ ...valid, improvement: '   ' }).improvement).toBeNull();
  });
  it.each([0, 6, 1.5, Number.NaN])('refuses an out-of-range or non-integer rating (%s)', (rating) => {
    expect(() => parseFeedbackGiftSubmission({ ...valid, rating })).toThrow(
      expect.objectContaining({ code: 'rewards.invalid_rating' }),
    );
  });
  it('refuses a message under the minimum length', () => {
    expect(() => parseFeedbackGiftSubmission({ rating: 5, message: 'too short' })).toThrow(
      expect.objectContaining({ code: 'rewards.message_too_short' }),
    );
  });
  it('refuses a message over the maximum length', () => {
    expect(() => parseFeedbackGiftSubmission({ rating: 5, message: 'x'.repeat(2001) })).toThrow(
      expect.objectContaining({ code: 'rewards.message_too_long' }),
    );
  });
  it('accepts a message exactly at the boundaries', () => {
    expect(() => parseFeedbackGiftSubmission({ rating: 5, message: 'x'.repeat(20) })).not.toThrow();
    expect(() => parseFeedbackGiftSubmission({ rating: 5, message: 'x'.repeat(2000) })).not.toThrow();
  });
});
