import { configuredMode, type ReadAvailability } from './model-availability';
import type { Actor } from '@/server/kernel/application/ports';
import { listVisibleModeDefinitions } from '../domain/modes/registry';
import type { StartableModeKey } from '../domain/modes/mode-keys';
import type { ModeSettingsRepository } from './ports';
export type ListVisibleModesDeps = {
  readonly availability?: ReadAvailability;
  readonly modeSettings: Pick<ModeSettingsRepository, 'overrides'>;
};
export const makeListVisibleModes =
  (deps: ListVisibleModesDeps) =>
  async (
    actor: Actor,
  ): Promise<{ modes: StartableModeKey[]; models: Partial<Record<StartableModeKey, readonly string[]>> }> => {
    const isAdmin = actor.kind === 'user' && actor.isAdmin;
    const [overrides, availability] = await Promise.all([deps.modeSettings.overrides(), deps.availability?.()]);
    const definitions = listVisibleModeDefinitions(overrides, isAdmin)
      .map((mode) => configuredMode(mode, availability))
      .filter((mode) => mode !== null);
    return {
      modes: definitions.map((mode) => mode.key),
      models: Object.fromEntries(definitions.map((mode) => [mode.key, mode.models.allowed])),
    };
  };
