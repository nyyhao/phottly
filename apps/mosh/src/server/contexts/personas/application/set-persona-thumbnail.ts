import type { Actor, UnitOfWork } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId } from '@/server/kernel/domain/brand';
import { setThumbnail, type Persona } from '../domain/persona';
import { personasErrors } from './errors';
import type { PersonaImageRepository, PersonaRepository } from './ports';
export type SetPersonaThumbnailCommand = {
  readonly personaId: PersonaId;
  readonly assetId: AssetId | null;
};
export type SetPersonaThumbnailDeps = {
  readonly uow: UnitOfWork;
  readonly personas: PersonaRepository;
  readonly personaImages: PersonaImageRepository;
};
export const makeSetPersonaThumbnail =
  (deps: SetPersonaThumbnailDeps) =>
  async (actor: Actor, command: SetPersonaThumbnailCommand): Promise<Persona> => {
    if (actor.kind !== 'user') throw personasErrors.actorNotUser();
    const persona = await deps.personas.findById(command.personaId);
    if (!persona || (!actor.isAdmin && persona.ownerId !== actor.userId) || persona.archivedAt !== null) {
      throw personasErrors.personaNotFound();
    }
    if (command.assetId !== null && command.assetId !== persona.anchorAssetId) {
      const images = await deps.personaImages.findByPersonaId(persona.id);
      if (!images.some((image) => image.assetId === command.assetId)) {
        throw personasErrors.thumbnailNotOwnImage();
      }
    }
    const updated = setThumbnail(persona, command.assetId);
    await deps.uow.run((tx) => deps.personas.save(tx, updated));
    return updated;
  };
