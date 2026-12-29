import type { Actor, Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { Platform } from '../domain/vocabulary';
import { notificationsErrors } from './errors';
import type { PushTokensRepository } from './ports';
export type RegisterPushTokenCommand = {
  readonly actor: Actor;
  readonly token: string;
  readonly platform: Platform;
  readonly deviceName: string | null;
};
export type RegisterPushTokenDeps = {
  readonly uow: UnitOfWork;
  readonly pushTokens: PushTokensRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeRegisterPushToken =
  (deps: RegisterPushTokenDeps) =>
  async (command: RegisterPushTokenCommand): Promise<void> => {
    if (command.actor.kind !== 'user') throw notificationsErrors.actorNotUser();
    const userId = command.actor.userId;
    const now = deps.clock.now();
    await deps.uow.run((tx) =>
      deps.pushTokens.upsert(tx, {
        id: deps.ids.newId(),
        userId,
        token: command.token,
        platform: command.platform,
        deviceName: command.deviceName,
        createdAt: now,
        lastRegisteredAt: now,
      }),
    );
  };
