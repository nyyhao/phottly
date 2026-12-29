import { STARTABLE_MODE_KEYS, type StartableModeKey } from '@/modes/_registry/keys';
import { RETIRED_MODE_KEYS, type RetiredModeKey } from '@/modes/_registry/retired';
export { RETIRED_MODE_KEYS, STARTABLE_MODE_KEYS, type RetiredModeKey, type StartableModeKey };
export const MODE_KEYS = [...STARTABLE_MODE_KEYS, ...RETIRED_MODE_KEYS] as const;
export type ModeKey = (typeof MODE_KEYS)[number];
export function isModeKey(value: string): value is ModeKey {
  return (MODE_KEYS as readonly string[]).includes(value);
}
