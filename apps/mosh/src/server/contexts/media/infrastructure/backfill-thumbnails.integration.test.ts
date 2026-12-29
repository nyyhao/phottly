import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { recordingJobQueue } from '@/server/kernel/testing/fakes';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { makeBackfillThumbnails } from '../application/backfill-thumbnails';
import { inMemoryBlobStore } from '../application/testing/fakes';
import { createUploadedAsset } from '../domain/asset';
import { buildThumbnailObjectKey } from '../domain/object-key';
import { createAssetRepository } from './db/asset-repository';
import { createSharpImageProcessor } from './image/sharp-image-processor';
const { db, close } = connectTestDatabase();
const assets = createAssetRepository(db);
const uow = createUnitOfWork(db);
const owner = randomUUID() as UserId;
async function tinyPng(): Promise<Uint8Array> {
  return sharp({ create: { width: 40, height: 20, channels: 3, background: { r: 10, g: 200, b: 10 } } })
    .png()
    .toBuffer();
}
function migratedAsset(offsetMs: number) {
  const id = randomUUID() as AssetId;
  return createUploadedAsset({
    id,
    ownerId: owner,
    mediaType: 'image',
    purpose: 'reference',
    objectKey: `assets/${owner}/${id}.png`,
    contentType: 'image/png',
    sizeBytes: 1024,
    width: 40,
    height: 20,
    name: null,
    originalFileName: null,
    thumbnailStatus: 'none',
    expiresAt: null,
    createdAt: new Date(Date.now() + offsetMs),
  });
}
beforeAll(async () => {
  await db.execute(
    sql`insert into auth.users (id, email, raw_app_meta_data) values (${owner}, ${`${owner}@backfill.example`}, '{"provider":"google"}')`,
  );
});
afterAll(async () => {
  await db.execute(sql`delete from auth.users where id = ${owner}`);
  await close();
});
describe('backfillThumbnails (integration)', () => {
  it('backfills real migrated rows end to end and chains through every batch until none remain', async () => {
    const png = await tinyPng();
    const rows = [0, 1000, 2000].map((offset) => migratedAsset(offset));
    const blobStore = inMemoryBlobStore();
    for (const row of rows) await uow.run((tx) => assets.insert(tx, row));
    for (const row of rows) await blobStore.put(row.objectKey, png, row.contentType);
    const queue = recordingJobQueue();
    const backfillThumbnails = makeBackfillThumbnails({
      uow,
      assets,
      blobStore,
      imageProcessor: createSharpImageProcessor(),
      queue,
    });
    const first = await backfillThumbnails({ batchSize: 2 });
    expect(first.processed).toBe(2);
    expect(first.ready).toBe(2);
    expect(first.nextCursor).not.toBeNull();
    expect(queue.jobs).toHaveLength(1);
    const second = await backfillThumbnails({ cursor: first.nextCursor, batchSize: 2 });
    expect(second.processed).toBe(1);
    expect(second.nextCursor).toBeNull();
    expect(queue.jobs).toHaveLength(1);
    for (const row of rows) {
      const stored = await assets.findById(row.id);
      expect(stored?.thumbnailStatus).toBe('ready');
      expect(blobStore.objects.has(buildThumbnailObjectKey(row.ownerId, row.id))).toBe(true);
    }
  });
});
