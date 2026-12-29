import type { Actor } from '@/server/kernel/application/ports';
import type { PersonaId } from '@/server/kernel/domain/brand';
import type { Persona } from '../domain/persona';
import { personasErrors } from './errors';
import type { PersonaRepository } from './ports';
export type GetPersonaDeps = {
  readonly personas: PersonaRepository;
};
export const makeGetPersona =
  (deps: GetPersonaDeps) =>
  async (actor: Actor, personaId: PersonaId): Promise<Persona> => {
    if (actor.kind !== 'user') throw personasErrors.actorNotUser();
    const persona = await deps.personas.findById(personaId);
    if (!persona) throw personasErrors.personaNotFound();
    if (!actor.isAdmin && (persona.ownerId !== actor.userId || persona.archivedAt !== null)) {
      throw personasErrors.personaNotFound();
    }
    return persona;
  };
