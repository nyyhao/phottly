import type { UserId } from '@/server/kernel/domain/brand';
import type { PushEvent } from './push-event';
export type PushPreference = {
  readonly userId: UserId;
  readonly runFinished: boolean;
};
export const DEFAULT_RUN_FINISHED_PREFERENCE = true;
export function allowsPush(preference: Pick<PushPreference, 'runFinished'> | null, event: PushEvent): boolean {
  if (event.type === 'run_finished') return preference?.runFinished ?? DEFAULT_RUN_FINISHED_PREFERENCE;
  return true;
}
