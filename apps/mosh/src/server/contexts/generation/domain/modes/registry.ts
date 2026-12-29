import { STARTABLE_MODE_DEFINITIONS } from '@/modes/_registry/definitions';
import { effectiveAvailability, isModeVisibleTo, type ModeAvailabilityOverrides } from './availability';
import type { ModeDefinition, RetiredModeDefinition, StartableModeDefinition } from './mode-definition';
import { MODE_KEYS, type ModeKey, type RetiredModeKey } from './mode-keys';
import {
  legacyHook,
  legacyImageGeneration,
  legacySocialMagic,
  legacyUltrarealCandids,
  legacyUltrarealPosed,
  ultrarealFits,
  ultrarealSelfiesLegacy,
  ultrarealSlideshow,
  viral,
} from './retired';
const RETIRED_MODES: {
  readonly [Key in RetiredModeKey]: RetiredModeDefinition;
} = {
  ultrareal_selfies_legacy: ultrarealSelfiesLegacy,
  legacy_hook: legacyHook,
  legacy_ultrareal_candids: legacyUltrarealCandids,
  legacy_ultrareal_posed: legacyUltrarealPosed,
  legacy_social_magic: legacySocialMagic,
  legacy_image_generation: legacyImageGeneration,
  viral,
  ultrareal_fits: ultrarealFits,
  ultrareal_slideshow: ultrarealSlideshow,
};
const MODES: {
  readonly [Key in ModeKey]: ModeDefinition;
} = { ...STARTABLE_MODE_DEFINITIONS, ...RETIRED_MODES };
export function modeDefinition(key: ModeKey): ModeDefinition {
  return MODES[key];
}
export function findModeDefinition(key: string): ModeDefinition | null {
  return Object.hasOwn(MODES, key) ? MODES[key as ModeKey] : null;
}
export function isStartableMode(definition: ModeDefinition): definition is StartableModeDefinition {
  return definition.lifecycle !== 'retired';
}
export function listModeDefinitions(): readonly ModeDefinition[] {
  return MODE_KEYS.map((key) => MODES[key]);
}
export function listVisibleModeDefinitions(
  overrides: ModeAvailabilityOverrides,
  isAdmin: boolean,
): StartableModeDefinition[] {
  return listModeDefinitions()
    .filter(isStartableMode)
    .filter((definition) => isModeVisibleTo(effectiveAvailability(definition, overrides), isAdmin));
}
