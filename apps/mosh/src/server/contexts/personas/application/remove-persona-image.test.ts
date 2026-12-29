import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { createPersona, setThumbnail } from '../domain/persona';
import { createReferenceImage } from '../domain/persona-image';
import { makeRemovePersonaImage } from './remove-persona-image';
import { fakeMediaAssets, inMemoryPersonaImages, inMemoryPersonas } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const personaId = '22222222-2222-4222-8222-222222222222' as PersonaId;
const anchorAssetId = '33333333-3333-4333-8333-333333333333' as AssetId;
const referenceAssetId = '44444444-4444-4444-8444-444444444444' as AssetId;
const tx = {} as Transaction;
const now = new Date('2026-09-16T12:00:00Z');
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
async function setup(
  options: {
    thumbnailIsReference?: boolean;
  } = {},
) {
  const personas = inMemoryPersonas();
  const personaImages = inMemoryPersonaImages();
  const mediaAssets = fakeMediaAssets();
  let persona = createPersona({
    id: personaId,
    ownerId: owner,
    name: null,
    anchorAssetId,
    origin: 'upload',
    createdAt: now,
  });
  if (options.thumbnailIsReference) persona = setThumbnail(persona, referenceAssetId);
  await personas.insert(tx, persona);
  await personaImages.insert(
    tx,
    createReferenceImage({ id: 'img-1', personaId, assetId: referenceAssetId, position: 0, createdAt: now }),
  );
  const removePersonaImage = makeRemovePersonaImage({
    uow: immediateUnitOfWork(),
    personas,
    personaImages,
    mediaAssets,
  });
  return { removePersonaImage, personas, personaImages, mediaAssets };
}
describe('removePersonaImage', () => {
  it('deletes the row and archives its asset', async () => {
    const { removePersonaImage, personaImages, mediaAssets } = await setup();
    await removePersonaImage(user, { personaId, imageId: 'img-1' });
    expect(personaImages.all()).toEqual([]);
    expect(mediaAssets.archived).toEqual([referenceAssetId]);
  });
  it('clears the thumbnail override when it pointed at the removed image', async () => {
    const { removePersonaImage, personas } = await setup({ thumbnailIsReference: true });
    await removePersonaImage(user, { personaId, imageId: 'img-1' });
    expect((await personas.findById(personaId))!.thumbnailAssetId).toBeNull();
  });
  it('refuses an image that does not belong to this persona', async () => {
    const { removePersonaImage } = await setup();
    await expect(removePersonaImage(user, { personaId, imageId: 'missing' })).rejects.toMatchObject({
      code: 'personas.image_not_found',
    });
  });
  it('refuses a missing or someone else’s persona', async () => {
    const personas = inMemoryPersonas();
    const removePersonaImage = makeRemovePersonaImage({
      uow: immediateUnitOfWork(),
      personas,
      personaImages: inMemoryPersonaImages(),
      mediaAssets: fakeMediaAssets(),
    });
    await expect(removePersonaImage(user, { personaId, imageId: 'img-1' })).rejects.toMatchObject({
      code: 'personas.persona_not_found',
    });
  });
});
