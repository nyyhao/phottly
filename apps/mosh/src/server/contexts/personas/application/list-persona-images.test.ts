import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { archive, createPersona } from '../domain/persona';
import { createReferenceImage } from '../domain/persona-image';
import { makeListPersonaImages } from './list-persona-images';
import { inMemoryPersonaImages, inMemoryPersonas } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '99999999-9999-4999-8999-999999999999' as UserId;
const personaId = '22222222-2222-4222-8222-222222222222' as PersonaId;
const anchorAssetId = '33333333-3333-4333-8333-333333333333' as AssetId;
const tx = {} as Transaction;
const now = new Date('2026-09-16T12:00:00Z');
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
const admin: Actor = { kind: 'user', userId: stranger, isAdmin: true };
const system: Actor = { kind: 'system', name: 'test' };
function setup() {
  const personas = inMemoryPersonas();
  const personaImages = inMemoryPersonaImages();
  const listPersonaImages = makeListPersonaImages({ personas, personaImages });
  return { listPersonaImages, personas, personaImages };
}
async function seedPersona(personas: ReturnType<typeof inMemoryPersonas>, ownerId = owner) {
  const persona = createPersona({
    id: personaId,
    ownerId,
    name: null,
    anchorAssetId,
    origin: 'upload',
    createdAt: now,
  });
  await personas.insert(tx, persona);
  return persona;
}
describe('listPersonaImages', () => {
  it('returns the persona’s images for the owner', async () => {
    const { listPersonaImages, personas, personaImages } = setup();
    await seedPersona(personas);
    const image = createReferenceImage({
      id: '44444444-4444-4444-8444-444444444444',
      personaId,
      assetId: anchorAssetId,
      position: 0,
      createdAt: now,
    });
    await personaImages.insert(tx, image);
    await expect(listPersonaImages(user, personaId)).resolves.toEqual([image]);
  });
  it('refuses a non-user actor', async () => {
    const { listPersonaImages } = setup();
    await expect(listPersonaImages(system, personaId)).rejects.toMatchObject({ code: 'personas.actor_not_user' });
  });
  it('refuses a missing persona', async () => {
    const { listPersonaImages } = setup();
    await expect(listPersonaImages(user, personaId)).rejects.toMatchObject({ code: 'personas.persona_not_found' });
  });
  it('refuses someone else’s persona for a non-admin actor', async () => {
    const { listPersonaImages, personas } = setup();
    await seedPersona(personas, stranger);
    await expect(listPersonaImages(user, personaId)).rejects.toMatchObject({ code: 'personas.persona_not_found' });
  });
  it('lets an admin read someone else’s images', async () => {
    const { listPersonaImages, personas } = setup();
    await seedPersona(personas, stranger);
    await expect(listPersonaImages(admin, personaId)).resolves.toEqual([]);
  });
  it('refuses an archived persona for a non-admin actor', async () => {
    const { listPersonaImages, personas } = setup();
    const persona = await seedPersona(personas);
    await personas.save(tx, archive(persona, now));
    await expect(listPersonaImages(user, personaId)).rejects.toMatchObject({ code: 'personas.persona_not_found' });
  });
});
