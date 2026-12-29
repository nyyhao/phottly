import { AppError } from '@/server/kernel/domain/errors';
export const rewardsErrors = {
  actorNotUser: () =>
    new AppError('forbidden', 'rewards.actor_not_user', 'This action is performed on behalf of a signed-in user.'),
  adminRequired: () =>
    new AppError('forbidden', 'rewards.admin_required', 'This action is only available to admins.'),
  streakSubscriptionRequired: () =>
    new AppError(
      'forbidden',
      'rewards.subscription_required',
      'An active subscription is required for the daily bonus.',
    ),
  alreadyClaimedToday: () =>
    new AppError('conflict', 'rewards.already_claimed_today', 'The daily bonus was already claimed today.'),
  feedbackSubscriptionRequired: () =>
    new AppError(
      'forbidden',
      'rewards.subscription_required',
      'An active subscription is required to claim the feedback gift.',
    ),
  feedbackNotEnoughRuns: (successfulRuns: number, required: number) =>
    new AppError(
      'forbidden',
      'rewards.not_enough_runs',
      `At least ${required} successful generations are required.`,
      {
        details: { successfulRuns, required },
      },
    ),
  feedbackAlreadyClaimed: () =>
    new AppError('conflict', 'rewards.feedback_already_claimed', 'The feedback gift has already been claimed.'),
  feedbackNothingToReset: () =>
    new AppError('not_found', 'rewards.feedback_nothing_to_reset', 'There is no feedback gift claim to reset.'),
};
