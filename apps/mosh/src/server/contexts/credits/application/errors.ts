import { AppError } from '@/server/kernel/domain/errors';
export const creditsErrors = {
  actorNotUser: () =>
    new AppError('forbidden', 'credits.actor_not_user', 'This action is performed on behalf of a signed-in user.'),
  adminRequired: () =>
    new AppError('forbidden', 'credits.admin_required', 'This action is only available to admins.'),
  balanceForbidden: () =>
    new AppError('forbidden', 'credits.balance_forbidden', 'You may only see your own balance.'),
  idempotencyKeyConflict: (idempotencyKey: string) =>
    new AppError(
      'conflict',
      'credits.idempotency_key_conflict',
      'This operation was already recorded differently.',
      {
        details: { idempotencyKey },
      },
    ),
};
