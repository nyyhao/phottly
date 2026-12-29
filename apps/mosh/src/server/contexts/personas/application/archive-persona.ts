import type { Actor, Clock, UnitOfWork } from '@/server/kernel/application/ports';
import type { PersonaId } from '@/server/kernel/domain/brand';
import { archive, type Persona } from '../domain/persona';
import { personasErrors } from './errors';
import type { MediaAssetsPort, PersonaImageRepository, PersonaRepository, RunsCleanupPort } from './ports';
export type ArchivePersonaCommand = {
  readonly personaId: PersonaId;
  readonly deleteStudioRuns: boolean;
};
export type ArchivePersonaDeps = {
  readonly uow: UnitOfWork;
  readonly personas: PersonaRepository;
  readonly personaImages: PersonaImageRepository;
  readonly mediaAssets: MediaAssetsPort;
  readonly runsCleanup: RunsCleanupPort;
  readonly clock: Clock;
};
export const makeArchivePersona =
  (deps: ArchivePersonaDeps) =>
  async (actor: Actor, command: ArchivePersonaCommand): Promise<Persona> => {
    if (actor.kind !== 'user') throw personasErrors.actorNotUser();
    const persona = await deps.personas.findById(command.personaId);
    if (!persona || (!actor.isAdmin && persona.ownerId !== actor.userId)) throw personasErrors.personaNotFound();
    if (persona.archivedAt !== null) return persona;
    const archived = archive(persona, deps.clock.now());
    const images = await deps.personaImages.findByPersonaId(persona.id);
    await deps.uow.run(async (tx) => {
      await deps.personas.save(tx, archived);
      if (command.deleteStudioRuns) await deps.runsCleanup.deleteRunsForPersona(tx, persona.ownerId, persona.id);
    });
    const assetIds = [persona.anchorAssetId, ...images.map((image) => image.assetId)];
    await Promise.all(assetIds.map((assetId) => deps.mediaAssets.archive(persona.ownerId, assetId)));
    return archived;
  };
