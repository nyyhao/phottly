import type { Actor } from '@/server/kernel/application/ports';
import type { ModelKey } from '../domain/models/model-keys';
import { effectiveAvailability, type ModeAvailability } from '../domain/modes/availability';
import type { ModeLabels, OutputKind, StartableModeDefinition } from '../domain/modes/mode-definition';
import type { StartableModeKey } from '../domain/modes/mode-keys';
import { findModeDefinition, isStartableMode, listModeDefinitions } from '../domain/modes/registry';
import { generationErrors } from './errors';
import type { ModeSettingsRepository } from './ports';
import { requireAdmin } from './require-admin';
export type AdminModeEntry = {
  readonly key: StartableModeKey;
  readonly labels: ModeLabels;
  readonly outputKind: OutputKind;
  readonly defaultAvailability: ModeAvailability;
  readonly override: ModeAvailability | null;
  readonly availability: ModeAvailability;
  readonly models: readonly ModelKey[];
  readonly planning: StartableModeDefinition['planning']['kind'];
};
export type ManageModesDeps = {
  readonly modeSettings: ModeSettingsRepository;
};
export const makeListAdminModes =
  (deps: ManageModesDeps) =>
  async (actor: Actor): Promise<readonly AdminModeEntry[]> => {
    requireAdmin(actor);
    const overrides = await deps.modeSettings.overrides();
    return listModeDefinitions()
      .filter(isStartableMode)
      .map((definition) => toEntry(definition, overrides.get(definition.key) ?? null));
  };
export const makeSetModeAvailability =
  (deps: ManageModesDeps) =>
  async (actor: Actor, mode: string, availability: ModeAvailability | null): Promise<AdminModeEntry> => {
    const admin = requireAdmin(actor);
    const definition = findModeDefinition(mode);
    if (!definition) throw generationErrors.unknownMode(mode);
    if (!isStartableMode(definition)) throw generationErrors.modeRetired(mode);
    const override = availability === definition.lifecycle ? null : availability;
    await deps.modeSettings.setAvailability(definition.key, override, admin.userId);
    return toEntry(definition, override);
  };
function toEntry(definition: StartableModeDefinition, override: ModeAvailability | null): AdminModeEntry {
  const overrides = new Map(override === null ? [] : [[definition.key, override]]);
  return {
    key: definition.key,
    labels: definition.labels,
    outputKind: definition.outputKind,
    defaultAvailability: definition.lifecycle,
    override,
    availability: effectiveAvailability(definition, overrides),
    models: definition.models.allowed,
    planning: definition.planning.kind,
  };
}
