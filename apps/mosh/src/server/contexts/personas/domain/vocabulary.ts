export const PERSONA_ORIGINS = ['upload', 'generated'] as const;
export type PersonaOrigin = (typeof PERSONA_ORIGINS)[number];
export const PERSONA_IMAGE_ROLES = ['reference', 'angle'] as const;
export type PersonaImageRole = (typeof PERSONA_IMAGE_ROLES)[number];
export const PERSONA_ANGLE_SLOTS = ['front', 'left', 'right'] as const;
export type PersonaAngleSlot = (typeof PERSONA_ANGLE_SLOTS)[number];
export const MAX_EXTRA_REFERENCE_IMAGES = 5;
export const MAX_PERSONA_NAME_LENGTH = 140;
