import type { Actor, UnitOfWork } from '@/server/kernel/application/ports';
import type { PersonaId } from '@/server/kernel/domain/brand';
import { setThumbnail } from '../domain/persona';
import { personasErrors } from './errors';
import type { MediaAssetsPort, PersonaImageRepository, PersonaRepository } from './ports';
export type RemovePersonaImageCommand = {
  readonly personaId: PersonaId;
  readonly imageId: string;
};
export type RemovePersonaImageDeps = {
  readonly uow: UnitOfWork;
  readonly personas: PersonaRepository;
  readonly personaImages: PersonaImageRepository;
  readonly mediaAssets: MediaAssetsPort;
};
export const makeRemovePersonaImage =
  (deps: RemovePersonaImageDeps) =>
  async (actor: Actor, command: RemovePersonaImageCommand): Promise<void> => {
    if (actor.kind !== 'user') throw personasErrors.actorNotUser();
    const persona = await deps.personas.findById(command.personaId);
    if (!persona || (!actor.isAdmin && persona.ownerId !== actor.userId) || persona.archivedAt !== null) {
      throw personasErrors.personaNotFound();
    }
    const image = await deps.personaImages.findById(command.imageId);
    if (!image || image.personaId !== persona.id) throw personasErrors.imageNotFound();
    await deps.uow.run(async (tx) => {
      await deps.personaImages.delete(tx, image.id);
      if (persona.thumbnailAssetId === image.assetId) {
        await deps.personas.save(tx, setThumbnail(persona, null));
      }
    });
    await deps.mediaAssets.archive(persona.ownerId, image.assetId);
  };
