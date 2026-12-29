import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { archive, createPersona } from '../domain/persona';
import { makeGetPersona } from './get-persona';
import { inMemoryPersonas } from './testing/fakes';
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
  const getPersona = makeGetPersona({ personas });
  return { getPersona, personas };
}
describe('getPersona', () => {
  it('returns the owner’s persona', async () => {
    const { getPersona, personas } = setup();
    const persona = createPersona({
      id: personaId,
      ownerId: owner,
      name: null,
      anchorAssetId,
      origin: 'upload',
      createdAt: now,
    });
    await personas.insert(tx, persona);
    await expect(getPersona(user, personaId)).resolves.toEqual(persona);
  });
  it('refuses a non-user actor', async () => {
    const { getPersona } = setup();
    await expect(getPersona(system, personaId)).rejects.toMatchObject({ code: 'personas.actor_not_user' });
  });
  it('refuses a missing persona', async () => {
    const { getPersona } = setup();
    await expect(getPersona(user, personaId)).rejects.toMatchObject({ code: 'personas.persona_not_found' });
  });
  it('refuses someone else’s persona for a non-admin actor', async () => {
    const { getPersona, personas } = setup();
    const persona = createPersona({
      id: personaId,
      ownerId: stranger,
      name: null,
      anchorAssetId,
      origin: 'upload',
      createdAt: now,
    });
    await personas.insert(tx, persona);
    await expect(getPersona(user, personaId)).rejects.toMatchObject({ code: 'personas.persona_not_found' });
  });
  it('refuses an archived persona for a non-admin actor', async () => {
    const { getPersona, personas } = setup();
    const persona = archive(
      createPersona({
        id: personaId,
        ownerId: owner,
        name: null,
        anchorAssetId,
        origin: 'upload',
        createdAt: now,
      }),
      now,
    );
    await personas.insert(tx, persona);
    await expect(getPersona(user, personaId)).rejects.toMatchObject({ code: 'personas.persona_not_found' });
  });
  it('lets an admin see any owner’s persona, archived or not', async () => {
    const { getPersona, personas } = setup();
    const persona = archive(
      createPersona({
        id: personaId,
        ownerId: owner,
        name: null,
        anchorAssetId,
        origin: 'upload',
        createdAt: now,
      }),
      now,
    );
    await personas.insert(tx, persona);
    await expect(getPersona(admin, personaId)).resolves.toEqual(persona);
  });
});
