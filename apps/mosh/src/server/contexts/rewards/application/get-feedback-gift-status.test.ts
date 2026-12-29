import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeGetFeedbackGiftStatus } from './get-feedback-gift-status';
import { fakeEntitlements, fakeUsage, inMemoryFeedbackGifts } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
describe('getFeedbackGiftStatus', () => {
  it('not claimed, eligible with an active subscription and enough runs', async () => {
    const feedbackGifts = inMemoryFeedbackGifts();
    const getStatus = makeGetFeedbackGiftStatus({
      feedbackGifts,
      entitlements: fakeEntitlements(new Map([[owner, { hasActiveSubscription: true, planTier: 'atelier' }]])),
      usage: fakeUsage(new Map([[owner, 5]])),
    });
    await expect(getStatus(ownerActor)).resolves.toEqual({
      claimed: false,
      eligible: true,
      successfulRuns: 5,
      requiredRuns: 3,
      rewardCredits: 500,
    });
  });
  it('not eligible without a subscription, unless admin', async () => {
    const getStatus = makeGetFeedbackGiftStatus({
      feedbackGifts: inMemoryFeedbackGifts(),
      entitlements: fakeEntitlements(),
      usage: fakeUsage(),
    });
    await expect(getStatus(ownerActor)).resolves.toMatchObject({ eligible: false });
    await expect(getStatus({ kind: 'user', userId: owner, isAdmin: true })).resolves.toMatchObject({
      eligible: true,
    });
  });
  it('reports claimed once a row exists', async () => {
    const feedbackGifts = inMemoryFeedbackGifts();
    await feedbackGifts.insert({} as never, {
      userId: owner,
      rating: 5,
      message: 'great',
      improvement: null,
      credits: 500,
      planTier: 'atelier',
      source: 'web',
      successfulRunsAtClaim: 5,
      ledgerEntryId: null,
      claimedAt: new Date(),
    });
    const getStatus = makeGetFeedbackGiftStatus({
      feedbackGifts,
      entitlements: fakeEntitlements(),
      usage: fakeUsage(),
    });
    await expect(getStatus(ownerActor)).resolves.toMatchObject({ claimed: true });
  });
  it('refuses a system actor', async () => {
    const getStatus = makeGetFeedbackGiftStatus({
      feedbackGifts: inMemoryFeedbackGifts(),
      entitlements: fakeEntitlements(),
      usage: fakeUsage(),
    });
    await expect(getStatus({ kind: 'system', name: 'worker' })).rejects.toMatchObject({
      code: 'rewards.actor_not_user',
    });
  });
});
