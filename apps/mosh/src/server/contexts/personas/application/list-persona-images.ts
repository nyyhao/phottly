import type { Actor } from '@/server/kernel/application/ports';
import type { PersonaId } from '@/server/kernel/domain/brand';
import type { PersonaImage } from '../domain/persona-image';
import { personasErrors } from './errors';
import type { PersonaImageRepository, PersonaRepository } from './ports';
export type ListPersonaImagesDeps = {
  readonly personas: PersonaRepository;
  readonly personaImages: PersonaImageRepository;
};
export const makeListPersonaImages =
  (deps: ListPersonaImagesDeps) =>
  async (actor: Actor, personaId: PersonaId): Promise<readonly PersonaImage[]> => {
    if (actor.kind !== 'user') throw personasErrors.actorNotUser();
    const persona = await deps.personas.findById(personaId);
    if (!persona) throw personasErrors.personaNotFound();
    if (!actor.isAdmin && (persona.ownerId !== actor.userId || persona.archivedAt !== null)) {
      throw personasErrors.personaNotFound();
    }
    return deps.personaImages.findByPersonaId(personaId);
  };
