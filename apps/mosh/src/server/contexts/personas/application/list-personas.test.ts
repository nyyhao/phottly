import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { createPersona } from '../domain/persona';
import { makeListPersonas } from './list-personas';
import { fakeStudioActivity, inMemoryPersonas } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const anchorAssetId = '33333333-3333-4333-8333-333333333333' as AssetId;
const tx = {} as Transaction;
const user: Actor = { kind: 'user', userId: owner, isAdmin: false };
const system: Actor = { kind: 'system', name: 'test' };
function persona(id: string, createdAt: Date) {
  return createPersona({
    id: id as PersonaId,
    ownerId: owner,
    name: null,
    anchorAssetId,
    origin: 'upload',
    createdAt,
  });
}
describe('listPersonas', () => {
  it('refuses a non-user actor', async () => {
    const listPersonas = makeListPersonas({ personas: inMemoryPersonas(), studioActivity: fakeStudioActivity() });
    await expect(listPersonas(system, { limit: 10 })).rejects.toMatchObject({ code: 'personas.actor_not_user' });
  });
  it('attaches the latest studio activity per persona, newest persona first', async () => {
    const personas = inMemoryPersonas();
    const first = persona('11111111-1111-4111-8111-111111111112', new Date('2026-09-01T00:00:00Z'));
    const second = persona('11111111-1111-4111-8111-111111111113', new Date('2026-09-02T00:00:00Z'));
    await personas.insert(tx, first);
    await personas.insert(tx, second);
    const activityAt = new Date('2026-09-10T00:00:00Z');
    const studioActivity = fakeStudioActivity(new Map([[first.id, activityAt]]));
    const listPersonas = makeListPersonas({ personas, studioActivity });
    const page = await listPersonas(user, { limit: 10 });
    expect(page.items.map((item) => item.persona.id)).toEqual([second.id, first.id]);
    expect(page.items.find((item) => item.persona.id === first.id)?.lastActivityAt).toEqual(activityAt);
    expect(page.items.find((item) => item.persona.id === second.id)?.lastActivityAt).toBeNull();
  });
  it('paginates with a cursor', async () => {
    const personas = inMemoryPersonas();
    const first = persona('11111111-1111-4111-8111-111111111112', new Date('2026-09-01T00:00:00Z'));
    const second = persona('11111111-1111-4111-8111-111111111113', new Date('2026-09-02T00:00:00Z'));
    await personas.insert(tx, first);
    await personas.insert(tx, second);
    const listPersonas = makeListPersonas({ personas, studioActivity: fakeStudioActivity() });
    const firstPage = await listPersonas(user, { limit: 1 });
    expect(firstPage.items.map((item) => item.persona.id)).toEqual([second.id]);
    expect(firstPage.nextCursor).not.toBeNull();
    const secondPage = await listPersonas(user, { limit: 1, cursor: firstPage.nextCursor! });
    expect(secondPage.items.map((item) => item.persona.id)).toEqual([first.id]);
    expect(secondPage.nextCursor).toBeNull();
  });
});
