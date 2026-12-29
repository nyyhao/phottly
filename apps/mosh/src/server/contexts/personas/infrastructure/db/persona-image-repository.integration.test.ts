import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AssetId, PersonaId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createAngleImage, createReferenceImage } from '../../domain/persona-image';
import { createPersonaImageRepository } from './persona-image-repository';
const { db, close } = connectTestDatabase();
const repository = createPersonaImageRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
const now = new Date('2026-09-16T12:00:00.000Z');
async function seedAsset(): Promise<AssetId> {
  const id = randomUUID() as AssetId;
  await db.execute(sql`
    insert into media.assets (id, user_id, media_type, origin, purpose, object_key, content_type, thumbnail_status)
    values (${id}, ${owner}, 'image', 'upload', 'face', ${`assets/${id}.png`}, 'image/png', 'ready')
  `);
  return id;
}
async function seedPersona(): Promise<PersonaId> {
  const id = randomUUID() as PersonaId;
  const anchorAssetId = await seedAsset();
  await db.execute(sql`
    insert into personas.personas (id, user_id, anchor_asset_id, origin) values (${id}, ${owner}, ${anchorAssetId}, 'upload')
  `);
  return id;
}
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@persona-images.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from personas.personas where user_id = ${owner}`);
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('PersonaImageRepository', () => {
  it('stores a reference image and loads it back identically', async () => {
    const personaId = await seedPersona();
    const assetId = await seedAsset();
    const image = createReferenceImage({ id: randomUUID(), personaId, assetId, position: 0, createdAt: now });
    await uow.run((tx) => repository.insert(tx, image));
    expect(await repository.findById(image.id)).toEqual(image);
    expect(await repository.findByPersonaId(personaId)).toEqual([image]);
  });
  it('stores an angle image with its slot', async () => {
    const personaId = await seedPersona();
    const assetId = await seedAsset();
    const image = createAngleImage({
      id: randomUUID(),
      personaId,
      assetId,
      angleSlot: 'left',
      position: 0,
      createdAt: now,
    });
    await uow.run((tx) => repository.insert(tx, image));
    expect((await repository.findById(image.id))!.angleSlot).toBe('left');
  });
  it('refuses a second image for an already-filled angle slot', async () => {
    const personaId = await seedPersona();
    const first = createAngleImage({
      id: randomUUID(),
      personaId,
      assetId: await seedAsset(),
      angleSlot: 'front',
      position: 0,
      createdAt: now,
    });
    await uow.run((tx) => repository.insert(tx, first));
    const second = createAngleImage({
      id: randomUUID(),
      personaId,
      assetId: await seedAsset(),
      angleSlot: 'front',
      position: 1,
      createdAt: now,
    });
    await expect(uow.run((tx) => repository.insert(tx, second))).rejects.toMatchObject({
      code: 'personas.angle_slot_filled',
    });
  });
  it('two concurrent uploads for the same slot: exactly one wins', async () => {
    const personaId = await seedPersona();
    const imageA = createAngleImage({
      id: randomUUID(),
      personaId,
      assetId: await seedAsset(),
      angleSlot: 'right',
      position: 0,
      createdAt: now,
    });
    const imageB = createAngleImage({
      id: randomUUID(),
      personaId,
      assetId: await seedAsset(),
      angleSlot: 'right',
      position: 0,
      createdAt: now,
    });
    const results = await Promise.allSettled([
      uow.run((tx) => repository.insert(tx, imageA)),
      uow.run((tx) => repository.insert(tx, imageB)),
    ]);
    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const refused = results.filter(
      (result) =>
        result.status === 'rejected' &&
        (
          result.reason as {
            code?: string;
          }
        ).code === 'personas.angle_slot_filled',
    );
    expect(fulfilled).toHaveLength(1);
    expect(refused).toHaveLength(1);
    const stored = await repository.findByPersonaId(personaId);
    expect(stored).toHaveLength(1);
    expect([imageA.id, imageB.id]).toContain(stored[0]!.id);
  });
  it('delete removes the row', async () => {
    const personaId = await seedPersona();
    const image = createReferenceImage({
      id: randomUUID(),
      personaId,
      assetId: await seedAsset(),
      position: 0,
      createdAt: now,
    });
    await uow.run((tx) => repository.insert(tx, image));
    await uow.run((tx) => repository.delete(tx, image.id));
    expect(await repository.findById(image.id)).toBeNull();
  });
  it('the database restricts deleting an asset still referenced by an image', async () => {
    const personaId = await seedPersona();
    const assetId = await seedAsset();
    const image = createReferenceImage({ id: randomUUID(), personaId, assetId, position: 0, createdAt: now });
    await uow.run((tx) => repository.insert(tx, image));
    await expect(db.execute(sql`delete from media.assets where id = ${assetId}`)).rejects.toThrow();
  });
});
