import { AppError } from '@/server/kernel/domain/errors';
export const identityErrors = {
  confirmEmail: () =>
    new AppError('invalid', 'identity.confirm_email', 'Check your inbox to confirm your email, then sign in.'),
  actorNotUser: () =>
    new AppError('forbidden', 'identity.actor_not_user', 'This action is taken on behalf of a signed-in user.'),
  adminOnly: () => new AppError('forbidden', 'identity.admin_only', 'This is only available to admins.'),
  cannotChangeOwnRole: () =>
    new AppError('forbidden', 'identity.cannot_change_own_role', 'You cannot change your own role.'),
  invalidCredentials: () =>
    new AppError('invalid', 'identity.invalid_credentials', 'That email or password is not right.'),
  authProviderUnavailable: (cause?: unknown) =>
    new AppError(
      'unavailable',
      'identity.auth_provider_unavailable',
      'Sign-in is temporarily unavailable. Try again shortly.',
      {
        cause,
      },
    ),
  sessionInvalid: () =>
    new AppError('unauthenticated', 'identity.session_invalid', 'Your session has expired. Sign in again.'),
  userNotFound: () => new AppError('not_found', 'identity.user_not_found', 'This account could not be found.'),
  rateLimited: () =>
    new AppError('rate_limited', 'identity.rate_limited', 'Too many attempts. Try again shortly.'),
  tokenInvalid: () =>
    new AppError('invalid', 'identity.token_invalid', 'This link is no longer valid. Request a new one.'),
};
