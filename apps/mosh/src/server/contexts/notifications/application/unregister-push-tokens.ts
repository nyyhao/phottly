import type { Actor, UnitOfWork } from '@/server/kernel/application/ports';
import { notificationsErrors } from './errors';
import type { PushTokensRepository } from './ports';
export type UnregisterPushTokensCommand = {
  readonly actor: Actor;
  readonly tokens?: readonly string[];
};
export type UnregisterPushTokensDeps = {
  readonly uow: UnitOfWork;
  readonly pushTokens: PushTokensRepository;
};
export const makeUnregisterPushTokens =
  (deps: UnregisterPushTokensDeps) =>
  async (command: UnregisterPushTokensCommand): Promise<void> => {
    if (command.actor.kind !== 'user') throw notificationsErrors.actorNotUser();
    const userId = command.actor.userId;
    const tokens = command.tokens;
    await deps.uow.run((tx) =>
      tokens ? deps.pushTokens.remove(tx, userId, tokens) : deps.pushTokens.removeAllForUser(tx, userId),
    );
  };
