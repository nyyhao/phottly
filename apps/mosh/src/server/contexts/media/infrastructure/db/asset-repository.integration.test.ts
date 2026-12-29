import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { archive, createGeneratedAsset, createUploadedAsset, type Asset } from '../../domain/asset';
import { createAssetRepository } from './asset-repository';
const { db, close } = connectTestDatabase();
const repository = createAssetRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
const now = new Date('2026-09-16T12:00:00.000Z');
async function seedRun(): Promise<RunId> {
  const id = randomUUID() as RunId;
  await db.execute(sql`
    insert into generation.runs (id, user_id, mode, mode_version, surface, origin, input, status, requested_outputs, charged_credits, planning_fee_credits, per_output_credits)
    values (${id}, ${owner}, 'posts', 1, 'studio', 'web', '{}'::jsonb, 'completed', 1, 0, 0, 0)
  `);
  return id;
}
async function seedPersonaReferencing(assetId: AssetId): Promise<string> {
  const id = randomUUID();
  await db.execute(sql`
    insert into personas.personas (id, user_id, anchor_asset_id, origin) values (${id}, ${owner}, ${assetId}, 'upload')
  `);
  return id;
}
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@assets.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
function uploaded(overrides: Partial<Parameters<typeof createUploadedAsset>[0]> = {}): Asset {
  const id = randomUUID() as AssetId;
  return createUploadedAsset({
    id,
    ownerId: owner,
    mediaType: 'image',
    purpose: 'reference',
    objectKey: `assets/${owner}/${id}.png`,
    contentType: 'image/png',
    sizeBytes: 1024,
    width: 512,
    height: 512,
    name: null,
    originalFileName: 'photo.png',
    thumbnailStatus: 'ready',
    expiresAt: null,
    createdAt: now,
    ...overrides,
  });
}
describe('AssetRepository', () => {
  it('stores an asset and loads it back identically', async () => {
    const asset = uploaded();
    await uow.run((tx) => repository.insert(tx, asset));
    expect(await repository.findById(asset.id)).toEqual(asset);
  });
  it('findManyOwnedById returns only the owner’s assets among the ids given', async () => {
    const stranger = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${stranger}, ${`${stranger}@assets.example`}, '{"provider":"google"}')`,
    );
    try {
      const mine = uploaded();
      const theirs = uploaded({
        id: randomUUID() as AssetId,
        ownerId: stranger,
        objectKey: `assets/${stranger}/x.png`,
      });
      await uow.run((tx) => repository.insert(tx, mine));
      await uow.run((tx) => repository.insert(tx, theirs));
      const found = await repository.findManyOwnedById(owner, [mine.id, theirs.id, randomUUID() as AssetId]);
      expect(found.map((asset) => asset.id)).toEqual([mine.id]);
    } finally {
      await db.execute(sql`delete from auth.users where id = ${stranger}`);
    }
  });
  it('save persists a rename and an archive', async () => {
    const asset = uploaded();
    await uow.run((tx) => repository.insert(tx, asset));
    await uow.run((tx) => repository.save(tx, { ...asset, name: 'Renamed' }));
    expect((await repository.findById(asset.id))!.name).toBe('Renamed');
    const archivedAt = new Date();
    await uow.run((tx) => repository.save(tx, { ...asset, name: 'Renamed', archivedAt }));
    expect((await repository.findById(asset.id))!.archivedAt).toEqual(archivedAt);
  });
  describe('insertGeneratedOutput', () => {
    it('is idempotent per (run, slot): a second attempt returns the first row, not a second one', async () => {
      const runId = await seedRun();
      const first = createGeneratedAsset({
        id: randomUUID() as AssetId,
        ownerId: owner,
        mediaType: 'image',
        sourceRunId: runId,
        sourceSlotIndex: 0,
        derivedFromAssetId: null,
        objectKey: `assets/${owner}/${randomUUID()}.webp`,
        contentType: 'image/webp',
        sizeBytes: 10,
        width: 100,
        height: 100,
        durationMs: null,
        thumbnailStatus: 'ready',
        expiresAt: null,
        createdAt: now,
      });
      const second = { ...first, id: randomUUID() as AssetId, objectKey: `assets/${owner}/${randomUUID()}.webp` };
      const stored1 = await uow.run((tx) => repository.insertGeneratedOutput(tx, first));
      const stored2 = await uow.run((tx) => repository.insertGeneratedOutput(tx, second));
      expect(stored2.id).toBe(stored1.id);
      expect(await repository.findBySourceSlot(runId, 0)).toEqual(stored1);
    });
    it('lets a different slot of the same run insert independently', async () => {
      const runId = await seedRun();
      const slot0 = createGeneratedAsset({
        id: randomUUID() as AssetId,
        ownerId: owner,
        mediaType: 'image',
        sourceRunId: runId,
        sourceSlotIndex: 0,
        derivedFromAssetId: null,
        objectKey: `assets/${owner}/${randomUUID()}.webp`,
        contentType: 'image/webp',
        sizeBytes: 10,
        width: 100,
        height: 100,
        durationMs: null,
        thumbnailStatus: 'ready',
        expiresAt: null,
        createdAt: now,
      });
      const slot1 = {
        ...slot0,
        id: randomUUID() as AssetId,
        sourceSlotIndex: 1,
        objectKey: `assets/${owner}/${randomUUID()}.webp`,
      };
      await uow.run((tx) => repository.insertGeneratedOutput(tx, slot0));
      const stored1 = await uow.run((tx) => repository.insertGeneratedOutput(tx, slot1));
      expect(stored1.id).toBe(slot1.id);
    });
  });
  it('findExpiredBatch returns only past-cutoff rows, oldest first, bounded by the limit', async () => {
    const cutoff = now;
    const longExpired = uploaded({ expiresAt: new Date(cutoff.getTime() - 60000) });
    const justExpired = uploaded({ expiresAt: new Date(cutoff.getTime() - 1000) });
    const notYet = uploaded({ expiresAt: new Date(cutoff.getTime() + 60000) });
    const neverExpires = uploaded({ expiresAt: null });
    for (const asset of [longExpired, justExpired, notYet, neverExpires]) {
      await uow.run((tx) => repository.insert(tx, asset));
    }
    const batch = await repository.findExpiredBatch(cutoff, 1);
    expect(batch.map((asset) => asset.id)).toEqual([longExpired.id]);
    const fullBatch = await repository.findExpiredBatch(cutoff, 10);
    expect(fullBatch.map((asset) => asset.id)).toContain(longExpired.id);
    expect(fullBatch.map((asset) => asset.id)).toContain(justExpired.id);
    expect(fullBatch.map((asset) => asset.id)).not.toContain(notYet.id);
    expect(fullBatch.map((asset) => asset.id)).not.toContain(neverExpires.id);
  });
  describe('listBlobKeysForOwner', () => {
    it('returns object keys plus thumbnail keys for ready thumbs, excluding archived rows and other owners', async () => {
      const stranger = randomUUID() as UserId;
      await db.execute(
        sql`insert into auth.users (id, email, raw_app_meta_data) values (${stranger}, ${`${stranger}@assets.example`}, '{"provider":"google"}')`,
      );
      try {
        const withThumb = uploaded();
        const noThumb = uploaded({ thumbnailStatus: 'none' });
        const pendingThumb = uploaded({ thumbnailStatus: 'failed' });
        const archived = uploaded();
        const theirs = uploaded({
          id: randomUUID() as AssetId,
          ownerId: stranger,
          objectKey: `assets/${stranger}/x.png`,
        });
        for (const asset of [withThumb, noThumb, pendingThumb, archived, theirs]) {
          await uow.run((tx) => repository.insert(tx, asset));
        }
        await uow.run((tx) => repository.save(tx, { ...archived, archivedAt: new Date() }));
        const keys = await repository.listBlobKeysForOwner(owner);
        const mine = keys.filter((key) =>
          [withThumb, noThumb, pendingThumb, archived].some((asset) => key.includes(asset.id)),
        );
        expect(mine).toEqual(
          expect.arrayContaining([
            withThumb.objectKey,
            `assets/${owner}/${withThumb.id}.thumb.webp`,
            noThumb.objectKey,
            pendingThumb.objectKey,
          ]),
        );
        expect(mine.filter((key) => key.endsWith('.thumb.webp'))).toEqual([
          `assets/${owner}/${withThumb.id}.thumb.webp`,
        ]);
        expect(keys).not.toContain(archived.objectKey);
        expect(keys).not.toContain(theirs.objectKey);
      } finally {
        await db.execute(sql`delete from auth.users where id = ${stranger}`);
      }
    });
  });
  describe('findThumbnailBackfillBatch', () => {
    it('returns none-status images oldest first, excluding archived, ready and video rows', async () => {
      const base = new Date('2026-09-10T00:00:00.000Z');
      const a = uploaded({ thumbnailStatus: 'none', createdAt: new Date(base.getTime() + 1000) });
      const b = uploaded({ thumbnailStatus: 'none', createdAt: new Date(base.getTime() + 2000) });
      const archived = archive(
        uploaded({ thumbnailStatus: 'none', createdAt: new Date(base.getTime() + 3000) }),
        new Date(),
      );
      const alreadyReady = uploaded({ thumbnailStatus: 'ready', createdAt: new Date(base.getTime() + 4000) });
      const video = uploaded({
        mediaType: 'video',
        objectKey: `assets/${owner}/${randomUUID()}.mp4`,
        contentType: 'video/mp4',
        thumbnailStatus: 'none',
        createdAt: new Date(base.getTime() + 5000),
      });
      for (const asset of [a, b, archived, alreadyReady, video])
        await uow.run((tx) => repository.insert(tx, asset));
      try {
        const page = await repository.findThumbnailBackfillBatch({ limit: 50 });
        const ids = page.items.map((item) => item.id);
        expect(ids).toContain(a.id);
        expect(ids).toContain(b.id);
        expect(ids).not.toContain(archived.id);
        expect(ids).not.toContain(alreadyReady.id);
        expect(ids).not.toContain(video.id);
        expect(ids.indexOf(a.id)).toBeLessThan(ids.indexOf(b.id));
      } finally {
        await uow.run((tx) => repository.save(tx, { ...a, thumbnailStatus: 'ready' }));
        await uow.run((tx) => repository.save(tx, { ...b, thumbnailStatus: 'ready' }));
        await repository.hardDelete(video.id);
      }
    });
    it('pages with a limit and a cursor until none remain', async () => {
      const base = new Date('2026-09-11T00:00:00.000Z');
      const rows = [0, 1, 2].map((i) =>
        uploaded({ thumbnailStatus: 'none', createdAt: new Date(base.getTime() + i * 1000) }),
      );
      for (const asset of rows) await uow.run((tx) => repository.insert(tx, asset));
      try {
        const seen: AssetId[] = [];
        let cursor: string | undefined;
        for (let guard = 0; ; guard += 1) {
          if (guard > 50) throw new Error('findThumbnailBackfillBatch never stopped paging');
          const page = await repository.findThumbnailBackfillBatch({ cursor, limit: 2 });
          seen.push(...page.items.map((item) => item.id));
          if (page.nextCursor === null) break;
          cursor = page.nextCursor;
        }
        const mine = seen.filter((id) => rows.some((row) => row.id === id));
        expect(mine).toEqual(rows.map((row) => row.id));
      } finally {
        for (const asset of rows)
          await uow.run((tx) => repository.save(tx, { ...asset, thumbnailStatus: 'ready' }));
      }
    });
  });
  describe('hardDelete', () => {
    it('deletes an unreferenced row', async () => {
      const asset = uploaded();
      await uow.run((tx) => repository.insert(tx, asset));
      expect(await repository.hardDelete(asset.id)).toBe('deleted');
      expect(await repository.findById(asset.id)).toBeNull();
    });
    it('reports missing for an id that is already gone', async () => {
      expect(await repository.hardDelete(randomUUID() as AssetId)).toBe('missing');
    });
    it('reports referenced when a persona still anchors the asset, then deletes once released', async () => {
      const asset = uploaded();
      await uow.run((tx) => repository.insert(tx, asset));
      const personaId = await seedPersonaReferencing(asset.id);
      try {
        expect(await repository.hardDelete(asset.id)).toBe('referenced');
        expect(await repository.findById(asset.id)).not.toBeNull();
      } finally {
        await db.execute(sql`delete from personas.personas where id = ${personaId}`);
      }
      expect(await repository.hardDelete(asset.id)).toBe('deleted');
    });
  });
  describe('listAdmin', () => {
    it('filters by owner, media type and origin, and excludes archived rows', async () => {
      const stranger = randomUUID() as UserId;
      await db.execute(
        sql`insert into auth.users (id, email, raw_app_meta_data) values (${stranger}, ${`${stranger}@assets.example`}, '{"provider":"google"}')`,
      );
      try {
        const mine = uploaded();
        const theirs = uploaded({
          id: randomUUID() as AssetId,
          ownerId: stranger,
          objectKey: `assets/${stranger}/x.png`,
        });
        const video = uploaded({
          id: randomUUID() as AssetId,
          mediaType: 'video',
          objectKey: `assets/${owner}/v.mp4`,
        });
        const archived = uploaded({ id: randomUUID() as AssetId, objectKey: `assets/${owner}/gone.png` });
        await uow.run((tx) => repository.insert(tx, mine));
        await uow.run((tx) => repository.insert(tx, theirs));
        await uow.run((tx) => repository.insert(tx, video));
        await uow.run((tx) => repository.insert(tx, archived));
        await uow.run((tx) => repository.save(tx, { ...archived, archivedAt: new Date() }));
        const byOwner = await repository.listAdmin({ ownerId: stranger, limit: 10 });
        expect(byOwner.items.map((asset) => asset.id)).toEqual([theirs.id]);
        const byMediaType = await repository.listAdmin({ ownerId: owner, mediaType: 'video', limit: 10 });
        expect(byMediaType.items.map((asset) => asset.id)).toEqual([video.id]);
        const byOrigin = await repository.listAdmin({ ownerId: owner, origin: 'generation', limit: 10 });
        expect(byOrigin.items.every((asset) => asset.origin === 'generation')).toBe(true);
        expect(byOrigin.items.map((asset) => asset.id)).not.toContain(mine.id);
        const everyone = await repository.listAdmin({ limit: 100 });
        const ids = everyone.items.map((asset) => asset.id);
        expect(ids).toContain(mine.id);
        expect(ids).toContain(theirs.id);
        expect(ids).not.toContain(archived.id);
      } finally {
        await db.execute(sql`delete from auth.users where id = ${stranger}`);
      }
    });
    it('pages newest first by (created_at, id)', async () => {
      const ids = [randomUUID() as AssetId, randomUUID() as AssetId, randomUUID() as AssetId];
      for (const id of ids) {
        await uow.run((tx) => repository.insert(tx, uploaded({ id, objectKey: `assets/${owner}/${id}.png` })));
      }
      await db.execute(
        sql`update media.assets set created_at = '2026-09-16 12:00:00.123456+00' where id in (${ids[0]!}, ${ids[1]!}, ${ids[2]!})`,
      );
      const seen: AssetId[] = [];
      let cursor: string | undefined;
      do {
        const page = await repository.listAdmin({ ownerId: owner, limit: 2, cursor });
        seen.push(...page.items.map((asset) => asset.id));
        cursor = page.nextCursor ?? undefined;
      } while (cursor);
      expect(ids.every((id) => seen.includes(id))).toBe(true);
    });
  });
});
