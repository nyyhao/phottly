import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { makeResetFeedbackGift } from './reset-feedback-gift';
import { inMemoryCreditsPort, inMemoryFeedbackGifts } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const admin: Actor = { kind: 'user', userId: owner, isAdmin: true };
const nonAdmin: Actor = { kind: 'user', userId: owner, isAdmin: false };
async function seedClaim(feedbackGifts: ReturnType<typeof inMemoryFeedbackGifts>, credits: number) {
  await feedbackGifts.insert({} as never, {
    userId: owner,
    rating: 5,
    message: 'great',
    improvement: null,
    credits,
    planTier: 'admin',
    source: 'web',
    successfulRunsAtClaim: 5,
    ledgerEntryId: 'entry-1' as LedgerEntryId,
    claimedAt: new Date('2026-09-16T12:00:00Z'),
  });
}
describe('resetFeedbackGift', () => {
  it('deletes the claim and claws back the full reward when the balance covers it', async () => {
    const feedbackGifts = inMemoryFeedbackGifts();
    const credits = inMemoryCreditsPort();
    credits.balances.set(owner, 500);
    await seedClaim(feedbackGifts, 500);
    const reset = makeResetFeedbackGift({ uow: immediateUnitOfWork(), feedbackGifts, credits });
    await expect(reset(admin)).resolves.toEqual({ creditsReclaimed: 500 });
    expect(credits.balances.get(owner)).toBe(0);
    await expect(feedbackGifts.get(owner)).resolves.toBeNull();
  });
  it('resets the claim even when the credits were already spent, reclaiming only what is left', async () => {
    const feedbackGifts = inMemoryFeedbackGifts();
    const credits = inMemoryCreditsPort();
    credits.balances.set(owner, 120);
    await seedClaim(feedbackGifts, 500);
    const reset = makeResetFeedbackGift({ uow: immediateUnitOfWork(), feedbackGifts, credits });
    await expect(reset(admin)).resolves.toEqual({ creditsReclaimed: 120 });
    expect(credits.balances.get(owner)).toBe(0);
    await expect(feedbackGifts.get(owner)).resolves.toBeNull();
  });
  it('resets the claim with nothing reclaimed when the balance is already zero', async () => {
    const feedbackGifts = inMemoryFeedbackGifts();
    const credits = inMemoryCreditsPort();
    credits.balances.set(owner, 0);
    await seedClaim(feedbackGifts, 500);
    const reset = makeResetFeedbackGift({ uow: immediateUnitOfWork(), feedbackGifts, credits });
    await expect(reset(admin)).resolves.toEqual({ creditsReclaimed: 0 });
    await expect(feedbackGifts.get(owner)).resolves.toBeNull();
  });
  it('refuses a non-admin actor', async () => {
    const feedbackGifts = inMemoryFeedbackGifts();
    const credits = inMemoryCreditsPort();
    await seedClaim(feedbackGifts, 500);
    const reset = makeResetFeedbackGift({ uow: immediateUnitOfWork(), feedbackGifts, credits });
    await expect(reset(nonAdmin)).rejects.toMatchObject({ code: 'rewards.admin_required' });
    await expect(feedbackGifts.get(owner)).resolves.not.toBeNull();
  });
  it('refuses when there is nothing to reset', async () => {
    const reset = makeResetFeedbackGift({
      uow: immediateUnitOfWork(),
      feedbackGifts: inMemoryFeedbackGifts(),
      credits: inMemoryCreditsPort(),
    });
    await expect(reset(admin)).rejects.toMatchObject({ code: 'rewards.feedback_nothing_to_reset' });
  });
  it('refuses a system actor', async () => {
    const reset = makeResetFeedbackGift({
      uow: immediateUnitOfWork(),
      feedbackGifts: inMemoryFeedbackGifts(),
      credits: inMemoryCreditsPort(),
    });
    await expect(reset({ kind: 'system', name: 'worker' })).rejects.toMatchObject({
      code: 'rewards.actor_not_user',
    });
  });
});
