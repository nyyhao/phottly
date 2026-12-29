import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { archive, createPersona } from '../domain/persona';
import { createAngleImage, createReferenceImage } from '../domain/persona-image';
import { makeResolveIdentityReferences } from './resolve-identity-references';
import { inMemoryPersonaImages, inMemoryPersonas } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '99999999-9999-4999-8999-999999999999' as UserId;
const personaId = '22222222-2222-4222-8222-222222222222' as PersonaId;
const anchorAssetId = '33333333-3333-4333-8333-333333333333' as AssetId;
const frontAssetId = '44444444-4444-4444-8444-444444444444' as AssetId;
const leftAssetId = '55555555-5555-4555-8555-555555555555' as AssetId;
const tx = {} as Transaction;
const now = new Date('2026-09-16T12:00:00Z');
describe('resolveIdentityReferences', () => {
  it('returns the anchor and angle images in front/left/right order', async () => {
    const personas = inMemoryPersonas();
    const personaImages = inMemoryPersonaImages();
    await personas.insert(
      tx,
      createPersona({
        id: personaId,
        ownerId: owner,
        name: null,
        anchorAssetId,
        origin: 'upload',
        createdAt: now,
      }),
    );
    await personaImages.insert(
      tx,
      createAngleImage({
        id: 'img-1',
        personaId,
        assetId: leftAssetId,
        angleSlot: 'left',
        position: 0,
        createdAt: now,
      }),
    );
    await personaImages.insert(
      tx,
      createAngleImage({
        id: 'img-2',
        personaId,
        assetId: frontAssetId,
        angleSlot: 'front',
        position: 1,
        createdAt: now,
      }),
    );
    await personaImages.insert(
      tx,
      createReferenceImage({
        id: 'img-3',
        personaId,
        assetId: '66666666-6666-4666-8666-666666666666' as AssetId,
        position: 2,
        createdAt: now,
      }),
    );
    const resolve = makeResolveIdentityReferences({ personas, personaImages });
    await expect(resolve(owner, personaId)).resolves.toEqual({
      anchorAssetId,
      angleAssetIds: [frontAssetId, leftAssetId],
    });
  });
  it('is null for a missing persona', async () => {
    const resolve = makeResolveIdentityReferences({
      personas: inMemoryPersonas(),
      personaImages: inMemoryPersonaImages(),
    });
    await expect(resolve(owner, personaId)).resolves.toBeNull();
  });
  it('is null for someone else’s persona', async () => {
    const personas = inMemoryPersonas();
    await personas.insert(
      tx,
      createPersona({
        id: personaId,
        ownerId: stranger,
        name: null,
        anchorAssetId,
        origin: 'upload',
        createdAt: now,
      }),
    );
    const resolve = makeResolveIdentityReferences({ personas, personaImages: inMemoryPersonaImages() });
    await expect(resolve(owner, personaId)).resolves.toBeNull();
  });
  it('is null for an archived persona', async () => {
    const personas = inMemoryPersonas();
    await personas.insert(
      tx,
      archive(
        createPersona({
          id: personaId,
          ownerId: owner,
          name: null,
          anchorAssetId,
          origin: 'upload',
          createdAt: now,
        }),
        now,
      ),
    );
    const resolve = makeResolveIdentityReferences({ personas, personaImages: inMemoryPersonaImages() });
    await expect(resolve(owner, personaId)).resolves.toBeNull();
  });
});
