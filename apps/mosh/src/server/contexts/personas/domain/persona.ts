import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { invalidPersona } from './errors';
import { MAX_PERSONA_NAME_LENGTH, type PersonaOrigin } from './vocabulary';
export type Persona = {
  readonly id: PersonaId;
  readonly ownerId: UserId;
  readonly name: string | null;
  readonly anchorAssetId: AssetId;
  readonly thumbnailAssetId: AssetId | null;
  readonly origin: PersonaOrigin;
  readonly archivedAt: Date | null;
  readonly createdAt: Date;
};
export type CreatePersonaInput = {
  readonly id: PersonaId;
  readonly ownerId: UserId;
  readonly name: string | null;
  readonly anchorAssetId: AssetId;
  readonly origin: PersonaOrigin;
  readonly createdAt: Date;
};
export function createPersona(input: CreatePersonaInput): Persona {
  return {
    id: input.id,
    ownerId: input.ownerId,
    name: normalizeName(input.name),
    anchorAssetId: input.anchorAssetId,
    thumbnailAssetId: null,
    origin: input.origin,
    archivedAt: null,
    createdAt: input.createdAt,
  };
}
export function rename(persona: Persona, name: string | null): Persona {
  return { ...persona, name: normalizeName(name) };
}
export function setThumbnail(persona: Persona, assetId: AssetId | null): Persona {
  return { ...persona, thumbnailAssetId: assetId };
}
export function archive(persona: Persona, now: Date): Persona {
  return persona.archivedAt === null ? { ...persona, archivedAt: now } : persona;
}
export function isArchived(persona: Pick<Persona, 'archivedAt'>): boolean {
  return persona.archivedAt !== null;
}
function normalizeName(name: string | null): string | null {
  if (name === null) return null;
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw invalidPersona('A name cannot be blank.');
  }
  if (trimmed.length > MAX_PERSONA_NAME_LENGTH) {
    throw invalidPersona(`A name cannot be longer than ${MAX_PERSONA_NAME_LENGTH} characters.`, {
      length: trimmed.length,
    });
  }
  return trimmed;
}
