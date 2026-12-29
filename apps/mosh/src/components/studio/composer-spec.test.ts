import { describe, expect, it } from 'vitest';
import { PHOTOSHOOT_MODE_RULES, isPhotoshootGenerationMode } from '@/config/photoshoot-modes';
import {
  COMPOSER_MODE_SPEC,
  INITIAL_COMPOSER_SETTINGS,
  applySettingsPatch,
  type ComposerRequestContext,
  type ComposerSettings,
} from './composer-spec';
import type { ConversationComposerMode } from './studio-conversation-tab.types';
const MODES = Object.keys(COMPOSER_MODE_SPEC) as ConversationComposerMode[];
const EMPTY_SETTINGS: ComposerSettings = {
  frameCount: 6,
  renderModel: 'nano-banana-2',
  prompt: '',
  sourceFrameAssetId: null,
  sourceFrameUrl: null,
  retention: 'permanent',
  videoModel: 'kling-3-0-video',
  videoMode: 'std',
  videoDuration: 6,
  videoCustomPrompt: '',
  videoStartingFrameAssetId: null,
  videoStartingFrameUrl: null,
  inspoAssetId: null,
  inspoUrl: null,
};
function contextWith(
  settings: Partial<ComposerSettings> = {},
  personaAssetId = 'avatar-1',
): ComposerRequestContext {
  return {
    personaAssetId,
    baseRefAssetId: null,
    imageResolution: '1K',
    settings: { ...EMPTY_SETTINGS, ...settings },
  };
}
describe('composer mode spec', () => {
  it('covers exactly the modes the composer offers', () => {
    expect(MODES).toEqual(Object.keys(INITIAL_COMPOSER_SETTINGS));
  });
  it('maps every mode to a server mode the generate route accepts', () => {
    for (const mode of MODES) {
      const backendMode = COMPOSER_MODE_SPEC[mode].backendMode;
      if (mode === 'video') {
        expect(backendMode).toBeNull();
        continue;
      }
      expect(isPhotoshootGenerationMode(backendMode)).toBe(true);
    }
  });
  it('keeps each mode default inside the server frame range', () => {
    for (const mode of MODES) {
      if (mode === 'video') continue;
      const spec = COMPOSER_MODE_SPEC[mode];
      const frameCount = INITIAL_COMPOSER_SETTINGS[mode].frameCount;
      const range = PHOTOSHOOT_MODE_RULES[spec.backendMode!];
      expect(frameCount).toBeGreaterThanOrEqual(range.min);
      expect(frameCount).toBeLessThanOrEqual(range.max);
    }
  });
  it('refuses every photoshoot-family mode with no subject chosen', () => {
    for (const mode of MODES) {
      if (mode === 'video') continue;
      expect(COMPOSER_MODE_SPEC[mode].validate(contextWith({}, ''))).not.toBeNull();
    }
  });
  it('names the missing input for the modes that need more than a subject', () => {
    expect(COMPOSER_MODE_SPEC.edit.validate(contextWith())).toBe('Click Edit on a photo first.');
    expect(COMPOSER_MODE_SPEC.edit.validate(contextWith({ sourceFrameAssetId: 'a1' }))).toBe(
      'Enter an edit prompt.',
    );
    expect(COMPOSER_MODE_SPEC.edit.validate(contextWith({ sourceFrameAssetId: 'a1', prompt: '  ' }))).toBe(
      'Enter an edit prompt.',
    );
    expect(COMPOSER_MODE_SPEC.custom.validate(contextWith())).toBe('Enter a prompt for Free mode.');
    expect(COMPOSER_MODE_SPEC.video.validate(contextWith({}, ''))).toBe(
      'Pick a generated asset to use as the starting frame.',
    );
    expect(COMPOSER_MODE_SPEC.video.validate(contextWith({ videoStartingFrameAssetId: 'a1' }, ''))).toBeNull();
  });
});
describe('composer run bodies (v1)', () => {
  const RUN_MODE_BY_COMPOSER_MODE: Record<ConversationComposerMode, string> = {
    photoshoot: 'posts',
    wall_text: 'selfies',
    variations: 'ultrareal_remix',
    edit: 'edit',
    custom: 'custom_scene',
    inspiration: 'inspiration',
    video: 'video',
  };
  const FULL_SETTINGS: Partial<ComposerSettings> = {
    sourceFrameAssetId: 'a1a1a1a1-1111-4111-8111-111111111111',
    prompt: 'x',
    inspoAssetId: 'b2b2b2b2-2222-4222-8222-222222222222',
    videoStartingFrameAssetId: 'c3c3c3c3-3333-4333-8333-333333333333',
  };
  it('names a v1 run mode and the resolved subject for every mode', () => {
    for (const mode of MODES) {
      const body = COMPOSER_MODE_SPEC[mode].buildRunBody(
        contextWith(FULL_SETTINGS, 'd4d4d4d4-4444-4444-8444-444444444444'),
      );
      expect(body.mode).toBe(RUN_MODE_BY_COMPOSER_MODE[mode]);
      expect(body.subjectPersonaId).toBe('d4d4d4d4-4444-4444-8444-444444444444');
    }
  });
  it.each(['photoshoot', 'wall_text'] as const)('includes only non-empty scene descriptions for %s', (mode) => {
    expect(COMPOSER_MODE_SPEC[mode].buildRunBody(contextWith({ prompt: '   ' })).input).not.toHaveProperty(
      'prompt',
    );
    expect(COMPOSER_MODE_SPEC[mode].buildRunBody(contextWith({ prompt: '  In the park  ' })).input).toHaveProperty(
      'prompt',
      'In the park',
    );
  });
  it('leaves Remix and Edit without a persona base override in v1 too', () => {
    for (const mode of ['variations', 'edit'] as const) {
      const input = COMPOSER_MODE_SPEC[mode].buildRunBody({
        ...contextWith({ ...FULL_SETTINGS }),
        baseRefAssetId: 'e5e5e5e5-5555-4555-8555-555555555555',
      }).input as Record<string, unknown>;
      expect(input).not.toHaveProperty('baseImageAssetId');
    }
  });
  it('sends the video run with the picked video model', () => {
    const body = COMPOSER_MODE_SPEC.video.buildRunBody(
      contextWith({ ...FULL_SETTINGS, videoModel: 'grok-imagine-1-5' }),
    );
    expect(body.model).toBe('grok-imagine-1-5');
    const input = body.input as Record<string, unknown>;
    expect(input.quality).toBe('std');
    expect(input.durationSeconds).toBe(6);
    expect(input.startFrameAssetId).toBe(FULL_SETTINGS.videoStartingFrameAssetId);
  });
  it("sends the user's own video prompt, trimmed", () => {
    const input = COMPOSER_MODE_SPEC.video.buildRunBody(
      contextWith({ ...FULL_SETTINGS, videoCustomPrompt: '  slow turn to camera  ' }),
    ).input as Record<string, unknown>;
    expect(input.prompt).toBe('slow turn to camera');
  });
  it('puts inspiration on its own surface', () => {
    expect(COMPOSER_MODE_SPEC.inspiration.buildRunBody(contextWith(FULL_SETTINGS)).surface).toBe('inspiration');
    for (const mode of MODES) {
      if (mode === 'inspiration') continue;
      expect(COMPOSER_MODE_SPEC[mode].buildRunBody(contextWith(FULL_SETTINGS)).surface).toBe('studio');
    }
  });
});
describe('composer settings', () => {
  it('starts every mode inside the range the server accepts', () => {
    for (const mode of MODES) {
      if (mode === 'video') continue;
      const { frameCount } = INITIAL_COMPOSER_SETTINGS[mode];
      const range = PHOTOSHOOT_MODE_RULES[COMPOSER_MODE_SPEC[mode].backendMode!];
      expect(frameCount).toBeGreaterThanOrEqual(range.min);
      expect(frameCount).toBeLessThanOrEqual(range.max);
    }
  });
  it('keeps one mode’s edit out of an unrelated mode', () => {
    const next = applySettingsPatch(INITIAL_COMPOSER_SETTINGS, 'variations', {
      frameCount: 12,
    });
    expect(next.variations.frameCount).toBe(12);
    expect(next.photoshoot.frameCount).toBe(INITIAL_COMPOSER_SETTINGS.photoshoot.frameCount);
  });
  it('shares one render model between Photoshoot and Selfies', () => {
    const next = applySettingsPatch(INITIAL_COMPOSER_SETTINGS, 'wall_text', {
      renderModel: 'nano-banana-pro',
    });
    expect(next.photoshoot.renderModel).toBe('nano-banana-pro');
    const sized = applySettingsPatch(INITIAL_COMPOSER_SETTINGS, 'wall_text', {
      frameCount: 9,
    });
    expect(sized.photoshoot.frameCount).toBe(INITIAL_COMPOSER_SETTINGS.photoshoot.frameCount);
  });
  it('shares one prompt box between Free mode and Edit', () => {
    const next = applySettingsPatch(INITIAL_COMPOSER_SETTINGS, 'custom', {
      prompt: 'a red coat',
    });
    expect(next.edit.prompt).toBe('a red coat');
  });
  it('returns the same object when nothing actually changes', () => {
    const same = applySettingsPatch(INITIAL_COMPOSER_SETTINGS, 'photoshoot', {
      frameCount: INITIAL_COMPOSER_SETTINGS.photoshoot.frameCount,
    });
    expect(same).toBe(INITIAL_COMPOSER_SETTINGS);
  });
});
