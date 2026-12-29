import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createGeneratedAsset, createUploadedAsset, type Asset } from '../../domain/asset';
import { createAssetLibraryQueries } from './asset-library-queries';
import { createAssetRepository } from './asset-repository';
const { db, close } = connectTestDatabase();
const repository = createAssetRepository(db);
const queries = createAssetLibraryQueries(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
const now = new Date('2026-09-16T12:00:00.000Z');
async function seedDeliveredRun(mode: string, surface: string): Promise<RunId> {
  const id = randomUUID() as RunId;
  await db.execute(sql`
    insert into generation.runs (id, user_id, mode, mode_version, surface, origin, input, status, requested_outputs, charged_credits, planning_fee_credits, per_output_credits)
    values (${id}, ${owner}, ${mode}, 1, ${surface}, 'web', '{}'::jsonb, 'completed', 1, 0, 0, 0)
  `);
  return id;
}
async function seedDeliveredSlot(runId: RunId, slotIndex: number, assetId: AssetId): Promise<void> {
  await db.execute(sql`
    insert into generation.run_slots (run_id, index, status, asset_id) values (${runId}, ${slotIndex}, 'delivered', ${assetId})
  `);
}
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@library.example`}, '{"provider":"google"}')`,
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
describe('AssetLibraryQueries', () => {
  it('lists the owner’s own assets, newest first, and never another owner’s', async () => {
    const stranger = randomUUID() as UserId;
    await db.execute(
      sql`insert into auth.users (id, email, raw_app_meta_data) values (${stranger}, ${`${stranger}@library.example`}, '{"provider":"google"}')`,
    );
    try {
      const older = uploaded({ createdAt: new Date(now.getTime() - 1000) });
      const newer = uploaded({ createdAt: now });
      const theirs = uploaded({
        id: randomUUID() as AssetId,
        ownerId: stranger,
        objectKey: `assets/${stranger}/x.png`,
      });
      await uow.run((tx) => repository.insert(tx, older));
      await uow.run((tx) => repository.insert(tx, newer));
      await uow.run((tx) => repository.insert(tx, theirs));
      const page = await queries.list(owner, { limit: 50 });
      const ids = page.items.map((item) => item.id);
      expect(ids).toEqual([newer.id, older.id]);
      expect(ids).not.toContain(theirs.id);
    } finally {
      await db.execute(sql`delete from auth.users where id = ${stranger}`);
    }
  });
  it('filters by purpose', async () => {
    const face = uploaded({ purpose: 'face' });
    const reference = uploaded({ purpose: 'reference' });
    await uow.run((tx) => repository.insert(tx, face));
    await uow.run((tx) => repository.insert(tx, reference));
    const page = await queries.list(owner, { purpose: 'face', limit: 50 });
    const ids = page.items.map((item) => item.id);
    expect(ids).toContain(face.id);
    expect(ids).not.toContain(reference.id);
  });
  it('filters by mediaType, origin and since', async () => {
    const image = uploaded({ mediaType: 'image', createdAt: now });
    const oldImage = uploaded({
      mediaType: 'image',
      createdAt: new Date(now.getTime() - 400 * 24 * 60 * 60 * 1000),
    });
    await uow.run((tx) => repository.insert(tx, image));
    await uow.run((tx) => repository.insert(tx, oldImage));
    const byMediaType = await queries.list(owner, { mediaType: 'image', limit: 50 });
    expect(byMediaType.items.map((item) => item.id)).toContain(image.id);
    const byOrigin = await queries.list(owner, { origin: 'upload', limit: 50 });
    expect(byOrigin.items.map((item) => item.id)).toContain(image.id);
    const since = await queries.list(owner, { since: new Date(now.getTime() - 1000), limit: 50 });
    expect(since.items.map((item) => item.id)).toContain(image.id);
    expect(since.items.map((item) => item.id)).not.toContain(oldImage.id);
  });
  it('excludes an archived asset', async () => {
    const asset = uploaded();
    await uow.run((tx) => repository.insert(tx, asset));
    await uow.run((tx) => repository.save(tx, { ...asset, archivedAt: new Date() }));
    const page = await queries.list(owner, { limit: 50 });
    expect(page.items.map((item) => item.id)).not.toContain(asset.id);
  });
  it('joins mode and surface from a delivered run output, and filters by them', async () => {
    const runId = await seedDeliveredRun('posts', 'studio');
    const output = createGeneratedAsset({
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
    await uow.run((tx) => repository.insertGeneratedOutput(tx, output));
    await seedDeliveredSlot(runId, 0, output.id);
    const page = await queries.list(owner, { limit: 50 });
    const item = page.items.find((candidate) => candidate.id === output.id);
    expect(item).toMatchObject({ mode: 'posts', surface: 'studio' });
    const byMode = await queries.list(owner, { mode: 'posts', limit: 50 });
    expect(byMode.items.map((candidate) => candidate.id)).toContain(output.id);
    const byOtherMode = await queries.list(owner, { mode: 'viral', limit: 50 });
    expect(byOtherMode.items.map((candidate) => candidate.id)).not.toContain(output.id);
  });
  it('pages newest first without skipping rows that share a timestamp', async () => {
    const ids: AssetId[] = [];
    for (let i = 0; i < 3; i += 1) {
      const asset = uploaded({ createdAt: now });
      await uow.run((tx) => repository.insert(tx, asset));
      ids.push(asset.id);
    }
    for (const id of ids) {
      await db.execute(sql`update media.assets set created_at = '2026-09-16 12:00:00.123456+00' where id = ${id}`);
    }
    const seen: AssetId[] = [];
    let cursor: string | undefined;
    do {
      const page = await queries.list(owner, { limit: 1, cursor });
      seen.push(...page.items.filter((item) => ids.includes(item.id)).map((item) => item.id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    expect([...seen].sort()).toEqual([...ids].sort());
  });
});
