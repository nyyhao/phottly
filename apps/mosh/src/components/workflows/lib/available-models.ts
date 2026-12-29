import { CREATION_IMAGE_MODELS, CREATION_VIDEO_MODELS } from '@/components/create/models';
import { MODEL_SLIDER_OPTIONS } from '@/components/studio/PowerSlider';
import type { IsModelVisible } from '@/modes/_kit/mode-visibility';
import type { StartableModeKey } from '@/modes/_registry/keys';
import {
  STUDIO_MODE_DEFAULT_FRAMES,
  type StudioWorkflowMode,
  type WorkflowNodeData,
  type WorkflowNodeType,
} from './types';

export const STUDIO_MODE_KEYS: Record<StudioWorkflowMode, StartableModeKey> = {
  photoshoot: 'posts',
  wall_text: 'selfies',
  newreal: 'ultrareal_selfies',
  custom: 'custom_scene',
};
export function workflowDefaults(
  type: WorkflowNodeType,
  visible: IsModelVisible,
  sticky: Partial<WorkflowNodeData> = {},
): Partial<WorkflowNodeData> | null {
  if (type === 'imageGenerate') {
    if (sticky.model && visible('create_image', sticky.model)) return {};
    const first = CREATION_IMAGE_MODELS.find((item) => visible('create_image', item.id));
    if (!first) return null;
    return { model: first.id, aspectRatio: first.aspectRatios.includes('1:1') ? '1:1' : first.aspectRatios[0] };
  }
  if (type === 'videoGenerate') {
    if (sticky.model && visible('create_video', sticky.model)) return {};
    const first = CREATION_VIDEO_MODELS.find((item) => visible('create_video', item.id));
    if (!first) return null;
    return {
      model: first.id,
      mode: first.modes?.[0],
      resolution: first.resolutions?.[0],
      durationSeconds: first.durations.includes(6) ? 6 : first.durations[0],
      aspectRatio: '9:16',
    };
  }
  if (type === 'studioMode') {
    for (const studioGenerationMode of ['photoshoot', 'custom', 'wall_text', 'newreal'] as const) {
      const key = STUDIO_MODE_KEYS[studioGenerationMode];
      const first =
        MODEL_SLIDER_OPTIONS.find((option) => option.value === 'nano-banana-2' && visible(key, option.value)) ??
        MODEL_SLIDER_OPTIONS.find((option) => visible(key, option.value));
      if (first)
        return {
          studioGenerationMode,
          renderModel: first.value,
          frameCount: STUDIO_MODE_DEFAULT_FRAMES[studioGenerationMode],
        };
    }
    return null;
  }
  return {};
}
