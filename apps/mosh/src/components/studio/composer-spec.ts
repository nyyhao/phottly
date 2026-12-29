import type { StartRunBody, Surface } from '@/contracts/generation';
import type { ImageResolution } from '@/server/contexts/generation/domain/models/render-spec';
import type { PersonaPhotoshootGenerationMode } from '@/config/photoshoot-modes';
import type { ConversationComposerMode, CustomRenderModel } from './studio-conversation-tab.types';
import type { VideoQuality } from '@/server/contexts/generation/domain/models/render-spec';
import { DEFAULT_VIDEO_STUDIO_MODEL, type VideoStudioModel } from './video-models';
export type ComposerSettings = {
  frameCount: number;
  renderModel: CustomRenderModel;
  prompt: string;
  sourceFrameAssetId: string | null;
  sourceFrameUrl: string | null;
  retention: 'permanent' | 'one_year';
  videoModel: VideoStudioModel;
  videoMode: VideoQuality;
  videoDuration: number;
  videoCustomPrompt: string;
  videoStartingFrameAssetId: string | null;
  videoStartingFrameUrl: string | null;
  inspoAssetId: string | null;
  inspoUrl: string | null;
};
type ComposerSubject = 'photoshoot' | 'selfies' | 'conversation';
export type ComposerRequestContext = {
  personaAssetId: string;
  baseRefAssetId: string | null;
  imageResolution: ImageResolution;
  settings: ComposerSettings;
};
type PendingRecordSpec =
  | {
      kind: 'photoshoot';
      idPrefix: string;
      title: string;
      frameCount: number;
      retention: 'permanent' | 'one_year';
      extraMetadata: Record<string, unknown>;
    }
  | {
      kind: 'video';
      idPrefix: string;
    };
type ComposerJobTracking = 'photoshoot' | 'selfies' | 'video' | 'none';
type ComposerModeSpec = {
  backendMode: PersonaPhotoshootGenerationMode | null;
  subject: ComposerSubject;
  tracking: ComposerJobTracking;
  failureMessage: string;
  validate: (context: ComposerRequestContext) => string | null;
  buildRunBody: (context: ComposerRequestContext) => StartRunBody;
  buildPending: (context: ComposerRequestContext) => PendingRecordSpec;
};
const NO_PERSONA = 'Select an avatar first.';
const NO_CONVERSATION = 'Select an avatar conversation first.';
function requireConversation(context: ComposerRequestContext): string | null {
  return context.personaAssetId ? null : NO_CONVERSATION;
}
function baseImageInput(context: ComposerRequestContext): {
  baseImageAssetId?: string;
} {
  return context.baseRefAssetId ? { baseImageAssetId: context.baseRefAssetId } : {};
}
function runBody(
  context: ComposerRequestContext,
  mode: string,
  input: Record<string, unknown>,
  options?: {
    surface?: Surface;
    model?: string | null;
    outputs?: number;
  },
): StartRunBody {
  return {
    mode,
    surface: options?.surface ?? 'studio',
    subjectPersonaId: context.personaAssetId,
    outputs: options?.outputs ?? context.settings.frameCount,
    ...(options?.model === null ? {} : { model: options?.model ?? context.settings.renderModel }),
    input,
  };
}
function simplePending(idPrefix: string, title: string, frameCount: number): PendingRecordSpec {
  return {
    kind: 'photoshoot',
    idPrefix,
    title,
    frameCount,
    retention: 'permanent',
    extraMetadata: {},
  };
}
export const COMPOSER_MODE_SPEC: Record<ConversationComposerMode, ComposerModeSpec> = {
  photoshoot: {
    backendMode: 'photoshoot',
    subject: 'photoshoot',
    tracking: 'photoshoot',
    failureMessage: 'Failed to start photoshoot generation.',
    validate: (context) => (context.personaAssetId ? null : NO_PERSONA),
    buildRunBody: (context) =>
      runBody(context, 'posts', {
        ...(context.settings.prompt.trim() ? { prompt: context.settings.prompt.trim() } : {}),
        ...baseImageInput(context),
      }),
    buildPending: (context) => ({
      kind: 'photoshoot',
      idPrefix: 'pending-photoshoot-',
      title: 'Generating Post',
      frameCount: context.settings.frameCount,
      retention: context.settings.retention,
      extraMetadata: { prompt: context.settings.prompt.trim() },
    }),
  },
  wall_text: {
    backendMode: 'wall_text',
    subject: 'selfies',
    tracking: 'selfies',
    failureMessage: 'Failed to start selfie generation.',
    validate: (context) => (context.personaAssetId ? null : NO_PERSONA),
    buildRunBody: (context) =>
      runBody(context, 'selfies', {
        style: 'casual',
        ...(context.settings.prompt.trim() ? { prompt: context.settings.prompt.trim() } : {}),
        ...baseImageInput(context),
      }),
    buildPending: (context) => ({
      kind: 'photoshoot',
      idPrefix: 'pending-selfies-',
      title: 'Generating selfie',
      frameCount: context.settings.frameCount,
      retention: 'permanent',
      extraMetadata: {
        wallTextMode: 'casual',
        prompt: context.settings.prompt.trim(),
      },
    }),
  },
  variations: {
    backendMode: 'social_magic',
    subject: 'conversation',
    tracking: 'none',
    failureMessage: 'Failed to start Variations generation.',
    validate: requireConversation,
    buildRunBody: (context) =>
      runBody(context, 'ultrareal_remix', {
        ...(context.settings.sourceFrameAssetId ? { sourceAssetId: context.settings.sourceFrameAssetId } : {}),
      }),
    buildPending: (context) =>
      simplePending('pending-variations-', 'Generating Variations', context.settings.frameCount),
  },
  edit: {
    backendMode: 'edit',
    subject: 'conversation',
    tracking: 'none',
    failureMessage: 'Failed to start Edit generation.',
    validate: (context) => {
      if (!context.personaAssetId) return NO_CONVERSATION;
      if (!context.settings.sourceFrameAssetId) return 'Click Edit on a photo first.';
      if (!context.settings.prompt.trim()) return 'Enter an edit prompt.';
      return null;
    },
    buildRunBody: (context) =>
      runBody(context, 'edit', {
        prompt: context.settings.prompt.trim(),
        sourceAssetId: context.settings.sourceFrameAssetId,
      }),
    buildPending: (context) => simplePending('pending-edit-', 'Generating Edit', context.settings.frameCount),
  },
  custom: {
    backendMode: 'custom',
    subject: 'conversation',
    tracking: 'photoshoot',
    failureMessage: 'Failed to start custom generation.',
    validate: (context) => {
      if (!context.personaAssetId) return NO_CONVERSATION;
      if (!context.settings.prompt.trim()) return 'Enter a prompt for Free mode.';
      return null;
    },
    buildRunBody: (context) =>
      runBody(context, 'custom_scene', {
        prompt: context.settings.prompt.trim(),
        ...baseImageInput(context),
      }),
    buildPending: (context) => ({
      kind: 'photoshoot',
      idPrefix: 'pending-custom-',
      title: 'Generating from prompt',
      frameCount: context.settings.frameCount,
      retention: 'permanent',
      extraMetadata: {
        customPrompt: context.settings.prompt.trim(),
        renderModel: context.settings.renderModel,
      },
    }),
  },
  inspiration: {
    backendMode: 'inspiration',
    subject: 'conversation',
    tracking: 'photoshoot',
    failureMessage: 'Failed to start inspiration generation.',
    validate: (context) => {
      if (!context.personaAssetId) return NO_CONVERSATION;
      if (!context.settings.inspoAssetId) return 'Add an inspo photo first.';
      return null;
    },
    buildRunBody: (context) =>
      runBody(
        context,
        'inspiration',
        {
          inspirationAssetId: context.settings.inspoAssetId,
          ...baseImageInput(context),
        },
        { surface: 'inspiration' },
      ),
    buildPending: (context) => ({
      kind: 'photoshoot',
      idPrefix: 'pending-inspiration-',
      title: 'Generating Inspiration',
      frameCount: context.settings.frameCount,
      retention: 'permanent',
      extraMetadata: {
        inspoAssetId: context.settings.inspoAssetId,
        renderModel: context.settings.renderModel,
      },
    }),
  },
  video: {
    backendMode: null,
    subject: 'conversation',
    tracking: 'video',
    failureMessage: 'Failed to start video generation.',
    validate: (context) => {
      const { videoStartingFrameUrl, videoStartingFrameAssetId } = context.settings;
      if (!videoStartingFrameUrl && !videoStartingFrameAssetId && !context.personaAssetId) {
        return 'Pick a generated asset to use as the starting frame.';
      }
      return null;
    },
    buildRunBody: (context) =>
      runBody(
        context,
        'video',
        {
          prompt: context.settings.videoCustomPrompt.trim(),
          quality: context.settings.videoMode,
          durationSeconds: context.settings.videoDuration,
          ...(context.settings.videoStartingFrameAssetId
            ? { startFrameAssetId: context.settings.videoStartingFrameAssetId }
            : {}),
        },
        { model: context.settings.videoModel },
      ),
    buildPending: () => ({ kind: 'video', idPrefix: 'pending-video-' }),
  },
};
export function backendModeFor(mode: ConversationComposerMode): PersonaPhotoshootGenerationMode | null {
  return COMPOSER_MODE_SPEC[mode].backendMode;
}
const SHARED_SETTING_FIELDS: Array<{
  field: keyof ComposerSettings;
  modes: ConversationComposerMode[];
}> = [
  { field: 'renderModel', modes: ['photoshoot', 'wall_text'] },
  { field: 'prompt', modes: ['custom', 'edit'] },
];
export type ComposerSettingsByMode = Record<ConversationComposerMode, ComposerSettings>;
export function applySettingsPatch(
  current: ComposerSettingsByMode,
  mode: ConversationComposerMode,
  patch: Partial<ComposerSettings>,
): ComposerSettingsByMode {
  const targets = new Map<ConversationComposerMode, Partial<ComposerSettings>>();
  targets.set(mode, { ...patch });
  for (const field of Object.keys(patch) as Array<keyof ComposerSettings>) {
    for (const group of SHARED_SETTING_FIELDS) {
      if (group.field !== field || !group.modes.includes(mode)) continue;
      for (const peer of group.modes) {
        if (peer === mode) continue;
        targets.set(peer, {
          ...(targets.get(peer) ?? {}),
          [field]: patch[field],
        } as Partial<ComposerSettings>);
      }
    }
  }
  let changed = false;
  const next = { ...current };
  for (const [target, fields] of targets) {
    const merged = { ...current[target], ...fields };
    if (
      (Object.keys(fields) as Array<keyof ComposerSettings>).some((key) => current[target][key] !== merged[key])
    ) {
      next[target] = merged;
      changed = true;
    }
  }
  return changed ? next : current;
}
export const INITIAL_COMPOSER_SETTINGS: ComposerSettingsByMode = (() => {
  const shared: ComposerSettings = {
    frameCount: 6,
    renderModel: 'nano-banana-2',
    prompt: '',
    sourceFrameAssetId: null,
    sourceFrameUrl: null,
    retention: 'permanent',
    videoModel: DEFAULT_VIDEO_STUDIO_MODEL,
    videoMode: 'std',
    videoDuration: 6,
    videoCustomPrompt: '',
    videoStartingFrameAssetId: null,
    videoStartingFrameUrl: null,
    inspoAssetId: null,
    inspoUrl: null,
  };
  return {
    photoshoot: { ...shared },
    wall_text: { ...shared },
    variations: { ...shared },
    edit: { ...shared, frameCount: 1 },
    custom: { ...shared, frameCount: 3 },
    inspiration: { ...shared, frameCount: 4 },
    video: { ...shared, frameCount: 1 },
  };
})();
