import type { Actor, UnitOfWork } from '@/server/kernel/application/ports';
import type { PersonaId } from '@/server/kernel/domain/brand';
import { rename, type Persona } from '../domain/persona';
import { personasErrors } from './errors';
import type { PersonaRepository } from './ports';
export type RenamePersonaCommand = {
  readonly personaId: PersonaId;
  readonly name: string | null;
};
export type RenamePersonaDeps = {
  readonly uow: UnitOfWork;
  readonly personas: PersonaRepository;
};
export const makeRenamePersona =
  (deps: RenamePersonaDeps) =>
  async (actor: Actor, command: RenamePersonaCommand): Promise<Persona> => {
    if (actor.kind !== 'user') throw personasErrors.actorNotUser();
    const persona = await deps.personas.findById(command.personaId);
    if (!persona || (!actor.isAdmin && persona.ownerId !== actor.userId) || persona.archivedAt !== null) {
      throw personasErrors.personaNotFound();
    }
    const renamed = rename(persona, command.name);
    await deps.uow.run((tx) => deps.personas.save(tx, renamed));
    return renamed;
  };
