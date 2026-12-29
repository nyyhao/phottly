import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { archive, createPersona } from '../domain/persona';
import { makeRenamePersona } from './rename-persona';
import { inMemoryPersonas } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const stranger = '99999999-9999-4999-8999-999999999999' as UserId;
const personaId = '22222222-2222-4222-8222-222222222222' as PersonaId;
const anchorAssetId = '33333333-3333-4333-8333-333333333333' as AssetId;
const tx = {} as Transaction;
const now = new Date('2026-09-16T12:00:00Z');
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
async function seeded(overrides: Partial<Parameters<typeof createPersona>[0]> = {}) {
  const personas = inMemoryPersonas();
  const persona = createPersona({
    id: personaId,
    ownerId: owner,
    name: null,
    anchorAssetId,
    origin: 'upload',
    createdAt: now,
    ...overrides,
  });
  await personas.insert(tx, persona);
  return { personas, persona };
}
describe('renamePersona', () => {
  it('renames the owner’s persona', async () => {
    const { personas } = await seeded();
    const renamePersona = makeRenamePersona({ uow: immediateUnitOfWork(), personas });
    const renamed = await renamePersona(user, { personaId, name: 'Alex' });
    expect(renamed.name).toBe('Alex');
    expect((await personas.findById(personaId))!.name).toBe('Alex');
  });
  it('refuses a missing persona', async () => {
    const personas = inMemoryPersonas();
    const renamePersona = makeRenamePersona({ uow: immediateUnitOfWork(), personas });
    await expect(renamePersona(user, { personaId, name: 'Alex' })).rejects.toMatchObject({
      code: 'personas.persona_not_found',
    });
  });
  it('refuses someone else’s persona', async () => {
    const { personas } = await seeded({ ownerId: stranger });
    const renamePersona = makeRenamePersona({ uow: immediateUnitOfWork(), personas });
    await expect(renamePersona(user, { personaId, name: 'Alex' })).rejects.toMatchObject({
      code: 'personas.persona_not_found',
    });
  });
  it('refuses an archived persona', async () => {
    const personas = inMemoryPersonas();
    const archived = archive(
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
    await personas.insert(tx, archived);
    const renamePersona = makeRenamePersona({ uow: immediateUnitOfWork(), personas });
    await expect(renamePersona(user, { personaId, name: 'Alex' })).rejects.toMatchObject({
      code: 'personas.persona_not_found',
    });
  });
});
