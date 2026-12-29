import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { makeSubmitFeedbackGift } from './submit-feedback-gift';
import { fakeEntitlements, fakeUsage, inMemoryCreditsPort, inMemoryFeedbackGifts } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const validMessage = 'This is genuinely useful feedback about the product experience.';
function setup(
  options: {
    eligible?: boolean;
    successfulRuns?: number;
    planTier?: string | null;
  } = {},
) {
  const feedbackGifts = inMemoryFeedbackGifts();
  const credits = inMemoryCreditsPort();
  const clock = fixedClock('2026-09-16T12:00:00Z');
  const planTier = 'planTier' in options ? options.planTier! : 'atelier';
  const entitlements = fakeEntitlements(
    new Map([[owner, { hasActiveSubscription: options.eligible ?? true, planTier }]]),
  );
  const usage = fakeUsage(new Map([[owner, options.successfulRuns ?? 5]]));
  const submit = makeSubmitFeedbackGift({
    uow: immediateUnitOfWork(),
    feedbackGifts,
    credits,
    entitlements,
    usage,
    clock,
  });
  return { submit, feedbackGifts, credits };
}
describe('submitFeedbackGift', () => {
  it('grants 500 credits and records the claim', async () => {
    const { submit, credits, feedbackGifts } = setup();
    const result = await submit(ownerActor, { rating: 5, message: validMessage, source: 'web' });
    expect(result).toEqual({ creditsAwarded: 500, balance: 500 });
    expect(credits.balances.get(owner)).toBe(500);
    await expect(feedbackGifts.get(owner)).resolves.toMatchObject({
      rating: 5,
      message: validMessage,
      credits: 500,
      planTier: 'atelier',
      source: 'web',
      successfulRunsAtClaim: 5,
    });
  });
  it('refuses a second claim for the same account', async () => {
    const { submit } = setup();
    await submit(ownerActor, { rating: 5, message: validMessage, source: 'web' });
    await expect(submit(ownerActor, { rating: 4, message: validMessage, source: 'web' })).rejects.toMatchObject({
      kind: 'conflict',
      code: 'rewards.feedback_already_claimed',
    });
  });
  it('refuses an invalid submission before touching the account', async () => {
    const { submit, feedbackGifts } = setup();
    await expect(submit(ownerActor, { rating: 9, message: validMessage, source: 'web' })).rejects.toMatchObject({
      code: 'rewards.invalid_rating',
    });
    await expect(feedbackGifts.get(owner)).resolves.toBeNull();
  });
  it('refuses without an active subscription, unless admin', async () => {
    const { submit } = setup({ eligible: false });
    await expect(submit(ownerActor, { rating: 5, message: validMessage, source: 'web' })).rejects.toMatchObject({
      code: 'rewards.subscription_required',
    });
  });
  it('an admin bypasses the subscription and generation-count gates, and records planTier "admin"', async () => {
    const { submit, feedbackGifts } = setup({ eligible: false, successfulRuns: 0, planTier: null });
    const admin: Actor = { kind: 'user', userId: owner, isAdmin: true };
    await submit(admin, { rating: 5, message: validMessage, source: 'web' });
    await expect(feedbackGifts.get(owner)).resolves.toMatchObject({ planTier: 'admin' });
  });
  it('refuses fewer than the minimum successful runs, unless admin', async () => {
    const { submit } = setup({ successfulRuns: 2 });
    await expect(submit(ownerActor, { rating: 5, message: validMessage, source: 'web' })).rejects.toMatchObject({
      code: 'rewards.not_enough_runs',
    });
  });
  it('refuses a system actor', async () => {
    const { submit } = setup();
    await expect(
      submit({ kind: 'system', name: 'worker' }, { rating: 5, message: validMessage, source: 'web' }),
    ).rejects.toMatchObject({ code: 'rewards.actor_not_user' });
  });
});
