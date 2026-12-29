import type { Actor, UnitOfWork } from '@/server/kernel/application/ports';
import { isAppError } from '@/server/kernel/domain/errors';
import { rewardsErrors } from './errors';
import type { CreditsPort, FeedbackGiftRepository } from './ports';
export type ResetFeedbackGiftResult = {
  readonly creditsReclaimed: number;
};
export type ResetFeedbackGiftDeps = {
  readonly uow: UnitOfWork;
  readonly feedbackGifts: FeedbackGiftRepository;
  readonly credits: CreditsPort;
};
export const makeResetFeedbackGift =
  (deps: ResetFeedbackGiftDeps) =>
  async (actor: Actor): Promise<ResetFeedbackGiftResult> => {
    if (actor.kind !== 'user') throw rewardsErrors.actorNotUser();
    if (!actor.isAdmin) throw rewardsErrors.adminRequired();
    const userId = actor.userId;
    return deps.uow.run(async (tx) => {
      const existing = await deps.feedbackGifts.delete(tx, userId);
      if (!existing) throw rewardsErrors.feedbackNothingToReset();
      if (existing.credits <= 0) return { creditsReclaimed: 0 };
      const idempotencyKey = `feedback_gift_reset:${userId}:${existing.claimedAt.toISOString()}`;
      const note = 'Feedback gift reset (admin test)';
      try {
        await deps.credits.reclaimReward(userId, tx, { userId, amount: existing.credits, note, idempotencyKey });
        return { creditsReclaimed: existing.credits };
      } catch (error) {
        if (!isAppError(error) || error.code !== 'credits.insufficient') throw error;
        const available = typeof error.details?.balance === 'number' ? error.details.balance : 0;
        if (available <= 0) return { creditsReclaimed: 0 };
        await deps.credits.reclaimReward(userId, tx, { userId, amount: available, note, idempotencyKey });
        return { creditsReclaimed: available };
      }
    });
  };
