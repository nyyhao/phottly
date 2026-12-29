import type { Actor, Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { PersonaId } from '@/server/kernel/domain/brand';
import { createReferenceImage, nextPosition, type PersonaImage } from '../domain/persona-image';
import { MAX_EXTRA_REFERENCE_IMAGES } from '../domain/vocabulary';
import { personasErrors } from './errors';
import type { MediaAssetsPort, MediaUploadInput, PersonaImageRepository, PersonaRepository } from './ports';
export type AddReferenceImageCommand = {
  readonly personaId: PersonaId;
  readonly upload: MediaUploadInput;
};
export type AddReferenceImageDeps = {
  readonly uow: UnitOfWork;
  readonly personas: PersonaRepository;
  readonly personaImages: PersonaImageRepository;
  readonly mediaAssets: MediaAssetsPort;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeAddReferenceImage =
  (deps: AddReferenceImageDeps) =>
  async (actor: Actor, command: AddReferenceImageCommand): Promise<PersonaImage> => {
    if (actor.kind !== 'user') throw personasErrors.actorNotUser();
    const persona = await deps.personas.findById(command.personaId);
    if (!persona || (!actor.isAdmin && persona.ownerId !== actor.userId) || persona.archivedAt !== null) {
      throw personasErrors.personaNotFound();
    }
    const existing = await deps.personaImages.findByPersonaId(persona.id);
    const referenceCount = existing.filter((image) => image.role === 'reference').length;
    if (referenceCount >= MAX_EXTRA_REFERENCE_IMAGES) throw personasErrors.referenceCapReached();
    const assetId = await deps.mediaAssets.uploadFace(persona.ownerId, command.upload);
    const image = createReferenceImage({
      id: deps.ids.newId(),
      personaId: persona.id,
      assetId,
      position: nextPosition(existing),
      createdAt: deps.clock.now(),
    });
    await deps.uow.run((tx) => deps.personaImages.insert(tx, image));
    return image;
  };
