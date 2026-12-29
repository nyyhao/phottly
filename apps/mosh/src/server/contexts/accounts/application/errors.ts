import { AppError } from '@/server/kernel/domain/errors';
import type { AccountGuard } from '../domain/vocabulary';
const GUARD_MESSAGES: Record<AccountGuard, string> = {
  ai_consent: 'AI data-processing consent is required before this can run.',
  age: 'Age verification is required before this can run.',
};
export const accountsErrors = {
  actorNotUser: () =>
    new AppError(
      'forbidden',
      'accounts.actor_not_user',
      'This action is performed on behalf of a signed-in user.',
    ),
  summaryForbidden: () =>
    new AppError('forbidden', 'accounts.summary_forbidden', 'You may only see your own account.'),
  adminRequired: () =>
    new AppError('forbidden', 'accounts.admin_required', 'This action is only available to admins.'),
  guardRequired: (guard: AccountGuard) =>
    new AppError('forbidden', `accounts.${guard}_required`, GUARD_MESSAGES[guard]),
  teaserUsed: () => new AppError('conflict', 'accounts.teaser_used', 'The free preview has already been used.'),
};
