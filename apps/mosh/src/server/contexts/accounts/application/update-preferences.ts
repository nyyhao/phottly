import type { Actor, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import { applyPreferencesPatch, DEFAULT_PREFERENCES, type Preferences } from '../domain/preferences';
import { accountsErrors } from './errors';
import type { PreferencesRepository } from './ports';
export type UpdatePreferencesCommand = Partial<Preferences>;
export type UpdatePreferencesDeps = {
  readonly uow: UnitOfWork;
  readonly preferences: PreferencesRepository;
};
export const makeUpdatePreferences =
  (deps: UpdatePreferencesDeps) =>
  async (actor: Actor, command: UpdatePreferencesCommand, tx?: Transaction): Promise<Preferences> => {
    if (actor.kind !== 'user') throw accountsErrors.actorNotUser();
    const current = (await deps.preferences.get(actor.userId, tx)) ?? DEFAULT_PREFERENCES;
    const next = applyPreferencesPatch(current, command);
    const run = (t: Transaction) => deps.preferences.upsert(t, actor.userId, next);
    if (tx) await run(tx);
    else await deps.uow.run(run);
    return next;
  };
