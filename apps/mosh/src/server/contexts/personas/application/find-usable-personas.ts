import type { PersonaId, UserId } from '@/server/kernel/domain/brand';
import type { PersonaRepository } from './ports';
export type FindUsablePersonasDeps = {
  readonly personas: PersonaRepository;
};
export const makeFindUsablePersonas =
  (deps: FindUsablePersonasDeps) =>
  async (ownerId: UserId, personaIds: readonly PersonaId[]): Promise<ReadonlySet<PersonaId>> => {
    if (personaIds.length === 0) return new Set();
    const owned = await deps.personas.findManyOwnedById(ownerId, personaIds);
    return new Set(owned.filter((persona) => persona.archivedAt === null).map((persona) => persona.id));
  };
