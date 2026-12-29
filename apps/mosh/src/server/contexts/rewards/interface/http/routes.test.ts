import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import { createRouteFactory } from '@/server/kernel/interface/http/route';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { createRewardsRoutes, type RewardsRouteUseCases } from './routes';
const user: Extract<
  Actor,
  {
    kind: 'user';
  }
> = {
  kind: 'user',
  userId: '11111111-1111-4111-8111-111111111111' as UserId,
  isAdmin: false,
};
function request(url: string, init?: ConstructorParameters<typeof NextRequest>[1]) {
  return new NextRequest(new URL(url, 'http://localhost'), init);
}
function buildRoutes(
  actor: Extract<
    Actor,
    {
      kind: 'user';
    }
  > | null,
  overrides: Partial<RewardsRouteUseCases> = {},
) {
  const defineRoute = createRouteFactory({ logger: recordingLogger(), resolveActor: async () => actor });
  const useCases: RewardsRouteUseCases = {
    getStreak: vi.fn(async () => ({
      currentStreak: 2,
      longestStreak: 5,
      lastClaimedOn: '2026-01-01',
      claimedToday: true,
      eligible: true,
      canClaimToday: false,
      nextRewardCredits: 20,
      totalEarnedCredits: 90,
    })),
    claimDailyStreak: vi.fn(async () => ({
      streakDay: 3,
      creditsAwarded: 30,
      currentStreak: 3,
      longestStreak: 5,
      balance: 130,
    })),
    getFeedbackGiftStatus: vi.fn(async () => ({
      claimed: false,
      eligible: true,
      successfulRuns: 4,
      requiredRuns: 3,
      rewardCredits: 500,
    })),
    submitFeedbackGift: vi.fn(async () => ({ creditsAwarded: 500, balance: 630 })),
    resetFeedbackGift: vi.fn(async () => ({ creditsReclaimed: 500 })),
    ...overrides,
  };
  return { routes: createRewardsRoutes(defineRoute, () => useCases), useCases };
}
describe('GET /api/v1/rewards/streak', () => {
  it('passes the streak summary through unchanged', async () => {
    const { routes } = buildRoutes(user);
    const response = await routes.getStreak(request('/api/v1/rewards/streak'), { params: Promise.resolve({}) });
    expect(await response.json()).toEqual({
      currentStreak: 2,
      longestStreak: 5,
      lastClaimedOn: '2026-01-01',
      claimedToday: true,
      eligible: true,
      canClaimToday: false,
      nextRewardCredits: 20,
      totalEarnedCredits: 90,
    });
  });
});
describe('POST /api/v1/rewards/streak/claims', () => {
  it('answers 201 with the claim result', async () => {
    const { routes } = buildRoutes(user);
    const response = await routes.claimDailyStreak(request('/api/v1/rewards/streak/claims', { method: 'POST' }), {
      params: Promise.resolve({}),
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      streakDay: 3,
      creditsAwarded: 30,
      currentStreak: 3,
      longestStreak: 5,
      balance: 130,
    });
  });
  it('maps "already claimed today" to a 409 conflict', async () => {
    const claimDailyStreak = vi.fn(async () => {
      throw new AppError(
        'conflict',
        'rewards.already_claimed_today',
        'The daily bonus was already claimed today.',
      );
    });
    const { routes } = buildRoutes(user, { claimDailyStreak });
    const response = await routes.claimDailyStreak(request('/api/v1/rewards/streak/claims', { method: 'POST' }), {
      params: Promise.resolve({}),
    });
    expect(response.status).toBe(409);
  });
});
describe('POST /api/v1/rewards/feedback-gift', () => {
  it('forwards a valid submission and answers 201', async () => {
    const { routes, useCases } = buildRoutes(user);
    const response = await routes.submitFeedbackGift(
      request('/api/v1/rewards/feedback-gift', {
        method: 'POST',
        body: JSON.stringify({
          rating: 5,
          message: 'This app genuinely saved me hours of editing work every week.',
          source: 'web',
        }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ creditsAwarded: 500, balance: 630 });
    expect(useCases.submitFeedbackGift).toHaveBeenCalledWith(user, {
      rating: 5,
      message: 'This app genuinely saved me hours of editing work every week.',
      improvement: undefined,
      source: 'web',
    });
  });
  it('rejects a message shorter than the minimum with the error envelope', async () => {
    const { routes } = buildRoutes(user);
    const response = await routes.submitFeedbackGift(
      request('/api/v1/rewards/feedback-gift', {
        method: 'POST',
        body: JSON.stringify({ rating: 5, message: 'too short', source: 'web' }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'kernel.invalid_body' } });
  });
  it('rejects a rating outside 1-5', async () => {
    const { routes } = buildRoutes(user);
    const response = await routes.submitFeedbackGift(
      request('/api/v1/rewards/feedback-gift', {
        method: 'POST',
        body: JSON.stringify({
          rating: 9,
          message: 'This app genuinely saved me hours of editing work every week.',
          source: 'web',
        }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(400);
  });
  it('refuses an anonymous caller with 401', async () => {
    const { routes } = buildRoutes(null);
    const response = await routes.getFeedbackGiftStatus(request('/api/v1/rewards/feedback-gift'), {
      params: Promise.resolve({}),
    });
    expect(response.status).toBe(401);
  });
});
describe('POST /api/v1/rewards/feedback-gift/reset', () => {
  it('passes the reset result through', async () => {
    const { routes, useCases } = buildRoutes({ ...user, isAdmin: true });
    const response = await routes.resetFeedbackGift(
      request('/api/v1/rewards/feedback-gift/reset', { method: 'POST' }),
      {
        params: Promise.resolve({}),
      },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ creditsReclaimed: 500 });
    expect(useCases.resetFeedbackGift).toHaveBeenCalledWith(expect.objectContaining({ isAdmin: true }));
  });
});
