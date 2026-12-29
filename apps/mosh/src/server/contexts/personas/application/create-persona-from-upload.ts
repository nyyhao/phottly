import type { Actor, Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { PersonaId } from '@/server/kernel/domain/brand';
import { createPersona, type Persona } from '../domain/persona';
import { personasErrors } from './errors';
import type { AccountGuardsPort, MediaAssetsPort, MediaUploadInput, PersonaRepository } from './ports';
export type CreatePersonaFromUploadCommand = {
  readonly name: string | null;
  readonly upload: MediaUploadInput;
};
export type CreatePersonaFromUploadDeps = {
  readonly uow: UnitOfWork;
  readonly personas: PersonaRepository;
  readonly mediaAssets: MediaAssetsPort;
  readonly accountGuards: AccountGuardsPort;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeCreatePersonaFromUpload =
  (deps: CreatePersonaFromUploadDeps) =>
  async (actor: Actor, command: CreatePersonaFromUploadCommand): Promise<Persona> => {
    if (actor.kind !== 'user') throw personasErrors.actorNotUser();
    const ownerId = actor.userId;
    await deps.accountGuards.assertMayUploadFaces(ownerId);
    const anchorAssetId = await deps.mediaAssets.uploadFace(ownerId, command.upload);
    const persona = createPersona({
      id: deps.ids.newId() as PersonaId,
      ownerId,
      name: command.name,
      anchorAssetId,
      origin: 'upload',
      createdAt: deps.clock.now(),
    });
    await deps.uow.run((tx) => deps.personas.insert(tx, persona));
    return persona;
  };
