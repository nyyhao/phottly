import { describe, expect, it } from 'vitest';
import { feedbackGiftSourceSchema } from '@/contracts/rewards';
import { FEEDBACK_GIFT_SOURCES } from '../../domain/vocabulary';
describe('rewards contract vocabularies match the domain', () => {
  it('feedback gift source', () => {
    expect([...feedbackGiftSourceSchema.options].sort()).toEqual([...FEEDBACK_GIFT_SOURCES].sort());
  });
});
