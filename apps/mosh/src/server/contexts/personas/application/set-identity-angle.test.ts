import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { createPersona } from '../domain/persona';
import { makeSetIdentityAngle } from './set-identity-angle';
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
  const setIdentityAngle = makeSetIdentityAngle({
    uow: immediateUnitOfWork(),
    personas,
    personaImages,
    mediaAssets,
    clock: fixedClock(now),
    ids: sequentialIds(),
  });
  return { setIdentityAngle, personaImages, mediaAssets };
}
describe('setIdentityAngle', () => {
  it('uploads and attaches a photo for an empty slot', async () => {
    const { setIdentityAngle, personaImages } = await setup();
    const image = await setIdentityAngle(user, { personaId, angleSlot: 'front', upload: upload() });
    expect(image.role).toBe('angle');
    expect(image.angleSlot).toBe('front');
    expect(personaImages.all()).toEqual([image]);
  });
  it('replaces an existing photo for the same slot, archiving the old asset', async () => {
    const { setIdentityAngle, personaImages, mediaAssets } = await setup();
    const first = await setIdentityAngle(user, { personaId, angleSlot: 'front', upload: upload() });
    const second = await setIdentityAngle(user, { personaId, angleSlot: 'front', upload: upload() });
    expect(second.id).not.toBe(first.id);
    expect(personaImages.all().map((image) => image.id)).toEqual([second.id]);
    expect(mediaAssets.archived).toEqual([first.assetId]);
  });
  it('lets different slots hold their own photos independently', async () => {
    const { setIdentityAngle, personaImages } = await setup();
    await setIdentityAngle(user, { personaId, angleSlot: 'front', upload: upload() });
    await setIdentityAngle(user, { personaId, angleSlot: 'left', upload: upload() });
    expect(
      personaImages
        .all()
        .map((image) => image.angleSlot)
        .sort(),
    ).toEqual(['front', 'left']);
  });
});
