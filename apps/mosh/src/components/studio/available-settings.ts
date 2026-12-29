import type { IsModeVisible, IsModelVisible } from '@/modes/_kit/mode-visibility';
import type { StartableModeKey } from '@/modes/_registry/keys';
import { INITIAL_COMPOSER_SETTINGS, type ComposerSettingsByMode } from './composer-spec';
import type { ConversationComposerMode } from './studio-conversation-tab.types';
import { fitVideoSettings, VIDEO_STUDIO_MODEL_OPTIONS } from './video-models';
import { MODEL_SLIDER_OPTIONS } from './PowerSlider';

export const STUDIO_KEYS: Record<ConversationComposerMode, StartableModeKey> = {
  photoshoot: 'posts',
  wall_text: 'selfies',
  variations: 'ultrareal_remix',
  edit: 'edit',
  custom: 'custom_scene',
  inspiration: 'inspiration',
  video: 'video',
};
const order: ConversationComposerMode[] = ['photoshoot', 'custom', 'wall_text', 'variations', 'edit', 'video'];
export function firstMode(visible: IsModeVisible) {
  return order.find((value) => visible(STUDIO_KEYS[value]));
}

export function initialSettings(visible: IsModelVisible): ComposerSettingsByMode {
  const settings = { ...INITIAL_COMPOSER_SETTINGS };
  for (const mode of Object.keys(settings) as ConversationComposerMode[]) {
    const key = STUDIO_KEYS[mode];
    const current = settings[mode];
    if (mode === 'video') {
      const selected = VIDEO_STUDIO_MODEL_OPTIONS.find((option) => visible(key, option.value));
      if (selected && !visible(key, current.videoModel)) {
        settings[mode] = {
          ...current,
          videoModel: selected.value,
          ...fitVideoSettings(selected.value, current.videoMode, current.videoDuration),
        };
      }
    } else if (!visible(key, current.renderModel)) {
      const selected = MODEL_SLIDER_OPTIONS.find((option) => visible(key, option.value));
      if (selected) settings[mode] = { ...current, renderModel: selected.value };
    }
  }
  return settings;
}
