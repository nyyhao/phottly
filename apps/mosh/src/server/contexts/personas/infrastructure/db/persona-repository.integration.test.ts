import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { archive, createPersona, rename, type Persona } from '../../domain/persona';
import { createPersonaRepository } from './persona-repository';
const { db, close } = connectTestDatabase();
const repository = createPersonaRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
const now = new Date('2026-09-16T12:00:00.000Z');
async function seedAsset(ownerId: UserId): Promise<AssetId> {
  const id = randomUUID() as AssetId;
  await db.execute(sql`
    insert into media.assets (id, user_id, media_type, origin, purpose, object_key, content_type, thumbnail_status)
    values (${id}, ${ownerId}, 'image', 'upload', 'face', ${`assets/${id}.png`}, 'image/png', 'ready')
  `);
  return id;
}
async function seedUser(): Promise<UserId> {
  const id = randomUUID() as UserId;
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${id}, ${`${id}@personas.example`}, '{"provider":"google"}')`,
  );
  return id;
}
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@personas.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from personas.personas where user_id = ${owner}`);
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
async function seededPersona(overrides: Partial<Persona> = {}): Promise<Persona> {
  const anchorAssetId = overrides.anchorAssetId ?? (await seedAsset(overrides.ownerId ?? owner));
  const persona = createPersona({
    id: randomUUID() as PersonaId,
    ownerId: owner,
    name: null,
    anchorAssetId,
    origin: 'upload',
    createdAt: now,
    ...overrides,
  });
  await uow.run((tx) => repository.insert(tx, persona));
  return persona;
}
describe('PersonaRepository', () => {
  it('stores a persona and loads it back identically', async () => {
    const persona = await seededPersona();
    expect(await repository.findById(persona.id)).toEqual(persona);
  });
  it('findManyOwnedById returns only the owner’s personas among the ids given', async () => {
    const stranger = await seedUser();
    try {
      const mine = await seededPersona();
      const theirsAnchor = await seedAsset(stranger);
      const theirs = createPersona({
        id: randomUUID() as PersonaId,
        ownerId: stranger,
        name: null,
        anchorAssetId: theirsAnchor,
        origin: 'upload',
        createdAt: now,
      });
      await uow.run((tx) => repository.insert(tx, theirs));
      const found = await repository.findManyOwnedById(owner, [mine.id, theirs.id, randomUUID() as PersonaId]);
      expect(found.map((persona) => persona.id)).toEqual([mine.id]);
    } finally {
      await db.execute(sql`delete from personas.personas where user_id = ${stranger}`);
      await db.execute(sql`delete from auth.users where id = ${stranger}`);
    }
  });
  it('save persists a rename and an archive', async () => {
    const persona = await seededPersona();
    await uow.run((tx) => repository.save(tx, rename(persona, 'Renamed')));
    expect((await repository.findById(persona.id))!.name).toBe('Renamed');
    const archivedAt = new Date();
    await uow.run((tx) => repository.save(tx, archive({ ...persona, name: 'Renamed' }, archivedAt)));
    expect((await repository.findById(persona.id))!.archivedAt).toEqual(archivedAt);
  });
  describe('list', () => {
    it('pages newest first and excludes archived personas', async () => {
      const listOwner = await seedUser();
      try {
        const older = await seededPersona({ ownerId: listOwner, createdAt: new Date(now.getTime() - 2000) });
        const newer = await seededPersona({ ownerId: listOwner, createdAt: new Date(now.getTime() - 1000) });
        const archivedAsset = await seedAsset(listOwner);
        const archivedPersona = createPersona({
          id: randomUUID() as PersonaId,
          ownerId: listOwner,
          name: null,
          anchorAssetId: archivedAsset,
          origin: 'upload',
          createdAt: now,
        });
        await uow.run((tx) => repository.insert(tx, archive(archivedPersona, now)));
        const firstPage = await repository.list(listOwner, { limit: 1 });
        expect(firstPage.items.map((p) => p.id)).toEqual([newer.id]);
        expect(firstPage.nextCursor).not.toBeNull();
        const secondPage = await repository.list(listOwner, { limit: 1, cursor: firstPage.nextCursor! });
        expect(secondPage.items.map((p) => p.id)).toEqual([older.id]);
        expect(secondPage.nextCursor).toBeNull();
      } finally {
        await db.execute(sql`delete from personas.personas where user_id = ${listOwner}`);
        await db.execute(sql`delete from auth.users where id = ${listOwner}`);
      }
    });
  });
  it('the database restricts deleting an anchor asset still in use', async () => {
    const persona = await seededPersona();
    await expect(db.execute(sql`delete from media.assets where id = ${persona.anchorAssetId}`)).rejects.toThrow();
  });
});
