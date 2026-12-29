import {
  MAX_EXTRA_REFERENCE_IMAGES,
  PERSONA_ANGLE_SLOTS,
  type PersonaAngleSlot,
} from '@/server/contexts/personas/domain/vocabulary';
export { PERSONA_ANGLE_SLOTS };
export type { PersonaAngleSlot };
export const PERSONA_MAX_EXTRA_BASE_REFS = MAX_EXTRA_REFERENCE_IMAGES;
export const PERSONA_MAX_BASES = PERSONA_MAX_EXTRA_BASE_REFS + 1;
export const PERSONA_TILE_THUMB_WIDTH = 192;
export function normalizePersonaAngleSlot(value: unknown): PersonaAngleSlot | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  return (PERSONA_ANGLE_SLOTS as readonly string[]).includes(normalized) ? (normalized as PersonaAngleSlot) : null;
}
