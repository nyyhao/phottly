import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { orderAngleAssetIds } from '../domain/persona-image';
import type { PersonaImageRepository, PersonaRepository } from './ports';
export type IdentityReferences = {
  readonly anchorAssetId: AssetId;
  readonly angleAssetIds: readonly AssetId[];
};
export type ResolveIdentityReferencesDeps = {
  readonly personas: PersonaRepository;
  readonly personaImages: PersonaImageRepository;
};
export const makeResolveIdentityReferences =
  (deps: ResolveIdentityReferencesDeps) =>
  async (ownerId: UserId, personaId: PersonaId): Promise<IdentityReferences | null> => {
    const persona = await deps.personas.findById(personaId);
    if (!persona || persona.ownerId !== ownerId || persona.archivedAt !== null) return null;
    const images = await deps.personaImages.findByPersonaId(personaId);
    return { anchorAssetId: persona.anchorAssetId, angleAssetIds: orderAngleAssetIds(images) };
  };
