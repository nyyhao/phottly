import {
  submitFeedbackGiftRequest,
  type ClaimDailyStreakResponse,
  type FeedbackGiftStatusResponse,
  type ResetFeedbackGiftResponse,
  type StreakSummaryResponse,
  type SubmitFeedbackGiftResponse,
} from '@/contracts/rewards';
import type { Actor } from '@/server/kernel/application/ports';
import type { createRouteFactory } from '@/server/kernel/interface/http/route';
import type { ClaimDailyStreakResult } from '../../application/claim-daily-streak';
import type { FeedbackGiftStatus } from '../../application/get-feedback-gift-status';
import type { StreakSummary } from '../../application/get-streak';
import type { ResetFeedbackGiftResult } from '../../application/reset-feedback-gift';
import type { SubmitFeedbackGiftCommand, SubmitFeedbackGiftResult } from '../../application/submit-feedback-gift';
type DefineRoute = ReturnType<typeof createRouteFactory>;
export type RewardsRouteUseCases = {
  readonly getStreak: (actor: Actor) => Promise<StreakSummary>;
  readonly claimDailyStreak: (actor: Actor) => Promise<ClaimDailyStreakResult>;
  readonly getFeedbackGiftStatus: (actor: Actor) => Promise<FeedbackGiftStatus>;
  readonly submitFeedbackGift: (
    actor: Actor,
    command: SubmitFeedbackGiftCommand,
  ) => Promise<SubmitFeedbackGiftResult>;
  readonly resetFeedbackGift: (actor: Actor) => Promise<ResetFeedbackGiftResult>;
};
export function createRewardsRoutes(defineRoute: DefineRoute, getUseCases: () => RewardsRouteUseCases) {
  return {
    getStreak: defineRoute({
      access: 'user',
      handle: async ({ actor }): Promise<StreakSummaryResponse> => getUseCases().getStreak(actor),
    }),
    claimDailyStreak: defineRoute({
      access: 'user',
      successStatus: 201,
      handle: async ({ actor }): Promise<ClaimDailyStreakResponse> => getUseCases().claimDailyStreak(actor),
    }),
    getFeedbackGiftStatus: defineRoute({
      access: 'user',
      handle: async ({ actor }): Promise<FeedbackGiftStatusResponse> => getUseCases().getFeedbackGiftStatus(actor),
    }),
    submitFeedbackGift: defineRoute({
      access: 'user',
      body: submitFeedbackGiftRequest,
      successStatus: 201,
      handle: async ({ actor, body }): Promise<SubmitFeedbackGiftResponse> =>
        getUseCases().submitFeedbackGift(actor, {
          rating: body.rating,
          message: body.message,
          improvement: body.improvement,
          source: body.source,
        }),
    }),
    resetFeedbackGift: defineRoute({
      access: 'user',
      handle: async ({ actor }): Promise<ResetFeedbackGiftResponse> => getUseCases().resetFeedbackGift(actor),
    }),
  };
}
