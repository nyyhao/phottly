import type { Actor, UnitOfWork } from '@/server/kernel/application/ports';
import { notificationsErrors } from './errors';
import type { PushPreferencesRepository } from './ports';
export type SetPushPreferenceCommand = {
  readonly actor: Actor;
  readonly runFinished: boolean;
};
export type SetPushPreferenceDeps = {
  readonly uow: UnitOfWork;
  readonly preferences: PushPreferencesRepository;
};
export const makeSetPushPreference =
  (deps: SetPushPreferenceDeps) =>
  async (command: SetPushPreferenceCommand): Promise<void> => {
    if (command.actor.kind !== 'user') throw notificationsErrors.actorNotUser();
    const userId = command.actor.userId;
    await deps.uow.run((tx) => deps.preferences.upsert(tx, userId, { runFinished: command.runFinished }));
  };
