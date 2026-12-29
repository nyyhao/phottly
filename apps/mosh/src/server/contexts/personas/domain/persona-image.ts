import type { AssetId, PersonaId } from '@/server/kernel/domain/brand';
import { invalidPersonaImage } from './errors';
import { PERSONA_ANGLE_SLOTS, type PersonaAngleSlot, type PersonaImageRole } from './vocabulary';
export type PersonaImage = {
  readonly id: string;
  readonly personaId: PersonaId;
  readonly assetId: AssetId;
  readonly role: PersonaImageRole;
  readonly angleSlot: PersonaAngleSlot | null;
  readonly position: number;
  readonly createdAt: Date;
};
export type CreateReferenceImageInput = {
  readonly id: string;
  readonly personaId: PersonaId;
  readonly assetId: AssetId;
  readonly position: number;
  readonly createdAt: Date;
};
export function createReferenceImage(input: CreateReferenceImageInput): PersonaImage {
  assertPosition(input.position);
  return {
    id: input.id,
    personaId: input.personaId,
    assetId: input.assetId,
    role: 'reference',
    angleSlot: null,
    position: input.position,
    createdAt: input.createdAt,
  };
}
export type CreateAngleImageInput = {
  readonly id: string;
  readonly personaId: PersonaId;
  readonly assetId: AssetId;
  readonly angleSlot: PersonaAngleSlot;
  readonly position: number;
  readonly createdAt: Date;
};
export function createAngleImage(input: CreateAngleImageInput): PersonaImage {
  assertPosition(input.position);
  return {
    id: input.id,
    personaId: input.personaId,
    assetId: input.assetId,
    role: 'angle',
    angleSlot: input.angleSlot,
    position: input.position,
    createdAt: input.createdAt,
  };
}
function assertPosition(position: number): void {
  if (!Number.isInteger(position) || position < 0) {
    throw invalidPersonaImage('A position must be a non-negative whole number.', { position });
  }
}
export function nextPosition(existing: readonly PersonaImage[]): number {
  return existing.reduce((max, image) => Math.max(max, image.position), -1) + 1;
}
export function orderAngleAssetIds(images: readonly PersonaImage[]): readonly AssetId[] {
  const bySlot = new Map<PersonaAngleSlot, AssetId>();
  for (const image of images) {
    if (image.role !== 'angle' || image.angleSlot === null || bySlot.has(image.angleSlot)) continue;
    bySlot.set(image.angleSlot, image.assetId);
  }
  return PERSONA_ANGLE_SLOTS.map((slot) => bySlot.get(slot)).filter(
    (assetId): assetId is AssetId => assetId !== undefined,
  );
}
