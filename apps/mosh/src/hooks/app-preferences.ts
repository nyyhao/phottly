import { DEFAULT_PREFERENCES, type Preferences } from '@/server/contexts/accounts/domain/preferences';
import { ASPECT_RATIOS, type AspectRatio } from '@/server/contexts/accounts/domain/vocabulary';
export type { AspectRatio };
export type AppPreferences = Omit<Preferences, 'studioTourSeenAt'> & {
  studioTourSeenAt: string | null;
};
export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  ...DEFAULT_PREFERENCES,
  studioTourSeenAt: null,
};
export function sanitizeAppPreferences(input: unknown): AppPreferences {
  const source = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const bool = (key: keyof AppPreferences): boolean =>
    typeof source[key] === 'boolean' ? (source[key] as boolean) : (DEFAULT_APP_PREFERENCES[key] as boolean);
  const aspect =
    typeof source.defaultAspectRatio === 'string' &&
    (ASPECT_RATIOS as readonly string[]).includes(source.defaultAspectRatio)
      ? (source.defaultAspectRatio as AspectRatio)
      : DEFAULT_APP_PREFERENCES.defaultAspectRatio;
  const studioTourSeenAt = typeof source.studioTourSeenAt === 'string' ? source.studioTourSeenAt : null;
  return {
    emailGenerationComplete: bool('emailGenerationComplete'),
    productUpdates: bool('productUpdates'),
    saveUploadedSelfies: bool('saveUploadedSelfies'),
    defaultAspectRatio: aspect,
    haptics: bool('haptics'),
    reduceMotion: bool('reduceMotion'),
    hideFailedGenerations: bool('hideFailedGenerations'),
    studioTourSeenAt,
  };
}
