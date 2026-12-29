import { AppError } from '@/server/kernel/domain/errors';
export const notificationsErrors = {
  actorNotUser: () =>
    new AppError(
      'forbidden',
      'notifications.actor_not_user',
      'This action is taken on behalf of a signed-in user.',
    ),
  senderUnavailable: (sender: string, cause?: unknown) =>
    new AppError('unavailable', 'notifications.sender_unavailable', 'Could not reach a notification provider.', {
      details: { sender },
      cause,
    }),
};
