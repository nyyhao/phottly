import type { StartableModeDefinition } from './mode-definition';
export const MODE_AVAILABILITIES = ['active', 'admin_only', 'disabled'] as const;
export type ModeAvailability = (typeof MODE_AVAILABILITIES)[number];
export type ModeAvailabilityOverrides = ReadonlyMap<string, ModeAvailability>;
export const NO_MODE_OVERRIDES: ModeAvailabilityOverrides = new Map();
export function effectiveAvailability(
  definition: StartableModeDefinition,
  overrides: ModeAvailabilityOverrides,
): ModeAvailability {
  return overrides.get(definition.key) ?? definition.lifecycle;
}
export function isModeVisibleTo(availability: ModeAvailability, isAdmin: boolean): boolean {
  return availability === 'active' || (availability === 'admin_only' && isAdmin);
}
