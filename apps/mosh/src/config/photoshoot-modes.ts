import { definition as remixDefinition } from '@/modes/ultrareal-remix/definition';
import { definition as postsDefinition } from '@/modes/posts/definition';
import { definition as selfiesDefinition } from '@/modes/selfies/definition';
import { definition as customSceneDefinition } from '@/modes/custom-scene/definition';
import { definition as editDefinition } from '@/modes/edit/definition';
import { definition as ultrarealSelfiesDefinition } from '@/modes/ultrareal-selfies/definition';
import { definition as inspirationDefinition } from '@/modes/inspiration/definition';
import { definition as ugcReactionDefinition } from '@/modes/ugc-reaction/definition';
import type { StartableModeDefinition } from '@/server/contexts/generation/domain/modes/mode-definition';
export type PersonaPhotoshootGenerationMode =
  'photoshoot' | 'custom' | 'edit' | 'wall_text' | 'social_magic' | 'newreal' | 'inspiration' | 'ugc_reaction';
type PhotoshootFrameRange = {
  min: number;
  max: number;
  defaultValue: number;
};
const LEGACY_MODE_DEFINITIONS: Record<PersonaPhotoshootGenerationMode, StartableModeDefinition> = {
  photoshoot: postsDefinition,
  custom: customSceneDefinition,
  edit: editDefinition,
  wall_text: selfiesDefinition,
  social_magic: remixDefinition,
  newreal: ultrarealSelfiesDefinition,
  inspiration: inspirationDefinition,
  ugc_reaction: ugcReactionDefinition,
};
export function photoshootModeDefinition(
  mode: PersonaPhotoshootGenerationMode,
): StartableModeDefinition | undefined {
  return LEGACY_MODE_DEFINITIONS[mode];
}
export const PHOTOSHOOT_MODE_RULES: Record<PersonaPhotoshootGenerationMode, PhotoshootFrameRange> =
  Object.fromEntries(
    (Object.keys(LEGACY_MODE_DEFINITIONS) as PersonaPhotoshootGenerationMode[]).map((mode) => {
      const { min, max, default: defaultValue } = LEGACY_MODE_DEFINITIONS[mode].outputs;
      return [mode, { min, max, defaultValue }];
    }),
  ) as Record<PersonaPhotoshootGenerationMode, PhotoshootFrameRange>;
const GENERATION_MODES = Object.keys(PHOTOSHOOT_MODE_RULES) as PersonaPhotoshootGenerationMode[];
export function isPhotoshootGenerationMode(value: unknown): value is PersonaPhotoshootGenerationMode {
  return typeof value === 'string' && (GENERATION_MODES as string[]).includes(value);
}
export function normalizePhotoshootGenerationMode(value: unknown): PersonaPhotoshootGenerationMode {
  if (typeof value !== 'string') {
    return 'photoshoot';
  }
  const normalized = value.trim().toLowerCase();
  return isPhotoshootGenerationMode(normalized) ? normalized : 'photoshoot';
}
export function clampPhotoshootFrameCount(value: unknown, mode: PersonaPhotoshootGenerationMode): number {
  const { min, max, defaultValue } = PHOTOSHOOT_MODE_RULES[mode];
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return defaultValue;
  }
  return Math.min(Math.max(Math.round(parsed), min), max);
}
