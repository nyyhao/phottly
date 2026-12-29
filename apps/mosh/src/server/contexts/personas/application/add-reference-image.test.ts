import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { createPersona } from '../domain/persona';
import { createReferenceImage } from '../domain/persona-image';
import { MAX_EXTRA_REFERENCE_IMAGES } from '../domain/vocabulary';
import { makeAddReferenceImage } from './add-reference-image';
import { fakeMediaAssets, inMemoryPersonaImages, inMemoryPersonas } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const personaId = '22222222-2222-4222-8222-222222222222' as PersonaId;
const anchorAssetId = '33333333-3333-4333-8333-333333333333' as AssetId;
const tx = {} as Transaction;
const now = new Date('2026-09-16T12:00:00Z');
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
function upload() {
  return { bytes: new Uint8Array([1]), contentType: 'image/png', originalFileName: null };
}
async function setup() {
  const personas = inMemoryPersonas();
  const personaImages = inMemoryPersonaImages();
  const mediaAssets = fakeMediaAssets();
  await personas.insert(
    tx,
    createPersona({ id: personaId, ownerId: owner, name: null, anchorAssetId, origin: 'upload', createdAt: now }),
  );
  const addReferenceImage = makeAddReferenceImage({
    uow: immediateUnitOfWork(),
    personas,
    personaImages,
    mediaAssets,
    clock: fixedClock(now),
    ids: sequentialIds(),
  });
  return { addReferenceImage, personaImages, mediaAssets };
}
describe('addReferenceImage', () => {
  it('uploads and attaches a reference image at the next position', async () => {
    const { addReferenceImage, personaImages, mediaAssets } = await setup();
    const image = await addReferenceImage(user, { personaId, upload: upload() });
    expect(image.role).toBe('reference');
    expect(image.position).toBe(0);
    expect(mediaAssets.uploads).toHaveLength(1);
    expect(personaImages.all()).toEqual([image]);
  });
  it('refuses a missing or someone else’s persona', async () => {
    const personas = inMemoryPersonas();
    const addReferenceImage = makeAddReferenceImage({
      uow: immediateUnitOfWork(),
      personas,
      personaImages: inMemoryPersonaImages(),
      mediaAssets: fakeMediaAssets(),
      clock: fixedClock(now),
      ids: sequentialIds(),
    });
    await expect(addReferenceImage(user, { personaId, upload: upload() })).rejects.toMatchObject({
      code: 'personas.persona_not_found',
    });
  });
  it('refuses once the extra-reference cap is reached, without uploading', async () => {
    const { addReferenceImage, personaImages, mediaAssets } = await setup();
    for (let i = 0; i < MAX_EXTRA_REFERENCE_IMAGES; i++) {
      await personaImages.insert(
        tx,
        createReferenceImage({
          id: `img-${i}`,
          personaId,
          assetId: `${i}` as AssetId,
          position: i,
          createdAt: now,
        }),
      );
    }
    await expect(addReferenceImage(user, { personaId, upload: upload() })).rejects.toMatchObject({
      code: 'personas.reference_cap_reached',
    });
    expect(mediaAssets.uploads).toHaveLength(0);
  });
});
