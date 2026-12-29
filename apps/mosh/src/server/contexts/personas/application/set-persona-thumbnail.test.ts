import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { createPersona } from '../domain/persona';
import { createReferenceImage } from '../domain/persona-image';
import { makeSetPersonaThumbnail } from './set-persona-thumbnail';
import { inMemoryPersonaImages, inMemoryPersonas } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const personaId = '22222222-2222-4222-8222-222222222222' as PersonaId;
const anchorAssetId = '33333333-3333-4333-8333-333333333333' as AssetId;
const referenceAssetId = '44444444-4444-4444-8444-444444444444' as AssetId;
const strangerAssetId = '55555555-5555-4555-8555-555555555555' as AssetId;
const tx = {} as Transaction;
const now = new Date('2026-09-16T12:00:00Z');
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
async function setup() {
  const personas = inMemoryPersonas();
  const personaImages = inMemoryPersonaImages();
  const persona = createPersona({
    id: personaId,
    ownerId: owner,
    name: null,
    anchorAssetId,
    origin: 'upload',
    createdAt: now,
  });
  await personas.insert(tx, persona);
  await personaImages.insert(
    tx,
    createReferenceImage({ id: 'img-1', personaId, assetId: referenceAssetId, position: 0, createdAt: now }),
  );
  const setPersonaThumbnail = makeSetPersonaThumbnail({ uow: immediateUnitOfWork(), personas, personaImages });
  return { setPersonaThumbnail, personas };
}
describe('setPersonaThumbnail', () => {
  it('accepts the anchor', async () => {
    const { setPersonaThumbnail } = await setup();
    const updated = await setPersonaThumbnail(user, { personaId, assetId: anchorAssetId });
    expect(updated.thumbnailAssetId).toBe(anchorAssetId);
  });
  it('accepts one of the persona’s own reference images', async () => {
    const { setPersonaThumbnail } = await setup();
    const updated = await setPersonaThumbnail(user, { personaId, assetId: referenceAssetId });
    expect(updated.thumbnailAssetId).toBe(referenceAssetId);
  });
  it('clears the override with null', async () => {
    const { setPersonaThumbnail } = await setup();
    await setPersonaThumbnail(user, { personaId, assetId: referenceAssetId });
    const updated = await setPersonaThumbnail(user, { personaId, assetId: null });
    expect(updated.thumbnailAssetId).toBeNull();
  });
  it('refuses an asset that is not one of the persona’s own images', async () => {
    const { setPersonaThumbnail } = await setup();
    await expect(setPersonaThumbnail(user, { personaId, assetId: strangerAssetId })).rejects.toMatchObject({
      code: 'personas.thumbnail_not_own_image',
    });
  });
});
