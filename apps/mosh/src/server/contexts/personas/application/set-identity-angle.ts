import type { Actor, Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { PersonaId } from '@/server/kernel/domain/brand';
import { createAngleImage, nextPosition, type PersonaImage } from '../domain/persona-image';
import type { PersonaAngleSlot } from '../domain/vocabulary';
import { personasErrors } from './errors';
import type { MediaAssetsPort, MediaUploadInput, PersonaImageRepository, PersonaRepository } from './ports';
export type SetIdentityAngleCommand = {
  readonly personaId: PersonaId;
  readonly angleSlot: PersonaAngleSlot;
  readonly upload: MediaUploadInput;
};
export type SetIdentityAngleDeps = {
  readonly uow: UnitOfWork;
  readonly personas: PersonaRepository;
  readonly personaImages: PersonaImageRepository;
  readonly mediaAssets: MediaAssetsPort;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeSetIdentityAngle =
  (deps: SetIdentityAngleDeps) =>
  async (actor: Actor, command: SetIdentityAngleCommand): Promise<PersonaImage> => {
    if (actor.kind !== 'user') throw personasErrors.actorNotUser();
    const persona = await deps.personas.findById(command.personaId);
    if (!persona || (!actor.isAdmin && persona.ownerId !== actor.userId) || persona.archivedAt !== null) {
      throw personasErrors.personaNotFound();
    }
    const existing = await deps.personaImages.findByPersonaId(persona.id);
    const current = existing.find((image) => image.role === 'angle' && image.angleSlot === command.angleSlot);
    if (current) {
      await deps.uow.run((tx) => deps.personaImages.delete(tx, current.id));
      await deps.mediaAssets.archive(persona.ownerId, current.assetId);
    }
    const assetId = await deps.mediaAssets.uploadFace(persona.ownerId, command.upload);
    const image = createAngleImage({
      id: deps.ids.newId(),
      personaId: persona.id,
      assetId,
      angleSlot: command.angleSlot,
      position: nextPosition(current ? existing.filter((image) => image.id !== current.id) : existing),
      createdAt: deps.clock.now(),
    });
    await deps.uow.run((tx) => deps.personaImages.insert(tx, image));
    return image;
  };
