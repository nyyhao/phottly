import type { AspectRatio } from './vocabulary';
export type Preferences = {
  readonly emailGenerationComplete: boolean;
  readonly productUpdates: boolean;
  readonly saveUploadedSelfies: boolean;
  readonly defaultAspectRatio: AspectRatio;
  readonly haptics: boolean;
  readonly reduceMotion: boolean;
  readonly hideFailedGenerations: boolean;
  readonly studioTourSeenAt: Date | null;
};
export const DEFAULT_PREFERENCES: Preferences = {
  emailGenerationComplete: true,
  productUpdates: false,
  saveUploadedSelfies: true,
  defaultAspectRatio: '3:4',
  haptics: true,
  reduceMotion: false,
  hideFailedGenerations: false,
  studioTourSeenAt: null,
};
export function applyPreferencesPatch(current: Preferences, patch: Partial<Preferences>): Preferences {
  return {
    emailGenerationComplete:
      patch.emailGenerationComplete !== undefined
        ? patch.emailGenerationComplete
        : current.emailGenerationComplete,
    productUpdates: patch.productUpdates !== undefined ? patch.productUpdates : current.productUpdates,
    saveUploadedSelfies:
      patch.saveUploadedSelfies !== undefined ? patch.saveUploadedSelfies : current.saveUploadedSelfies,
    defaultAspectRatio:
      patch.defaultAspectRatio !== undefined ? patch.defaultAspectRatio : current.defaultAspectRatio,
    haptics: patch.haptics !== undefined ? patch.haptics : current.haptics,
    reduceMotion: patch.reduceMotion !== undefined ? patch.reduceMotion : current.reduceMotion,
    hideFailedGenerations:
      patch.hideFailedGenerations !== undefined ? patch.hideFailedGenerations : current.hideFailedGenerations,
    studioTourSeenAt: patch.studioTourSeenAt !== undefined ? patch.studioTourSeenAt : current.studioTourSeenAt,
  };
}
