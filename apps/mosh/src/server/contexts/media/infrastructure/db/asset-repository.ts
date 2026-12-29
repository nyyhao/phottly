import {
  and,
  asc,
  count,
  desc,
  eq,
  getColumns,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  sql,
  sum,
  type SQL,
} from 'drizzle-orm';
import { decodeCursor, encodeCursor, type Page } from '@/server/kernel/application/cursor';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { Asset } from '../../domain/asset';
import { buildThumbnailObjectKey } from '../../domain/object-key';
import type { AdminAssetFilter, AssetRepository } from '../../application/ports';
import type { AssetOrigin, AssetPurpose, MediaType, ThumbnailStatus } from '../../domain/vocabulary';
import { assets } from './schema';
export function createAssetRepository(db: Database): AssetRepository {
  return {
    async insert(tx, asset) {
      const executor = toDbTransaction(tx);
      await executor.insert(assets).values(assetRow(asset));
    },
    async insertGeneratedOutput(tx, asset) {
      const executor = toDbTransaction(tx);
      try {
        await executor.transaction(async (nested) => {
          await nested.insert(assets).values(assetRow(asset));
        });
        return asset;
      } catch (error) {
        if (!isUniqueViolation(error, 'assets_source_run_slot_idx')) throw error;
        const [row] = await executor
          .select()
          .from(assets)
          .where(
            and(eq(assets.sourceRunId, asset.sourceRunId!), eq(assets.sourceSlotIndex, asset.sourceSlotIndex!)),
          );
        if (!row) throw error;
        return toAsset(row);
      }
    },
    async findBySourceSlot(runId: RunId, slotIndex: number) {
      const [row] = await db
        .select()
        .from(assets)
        .where(and(eq(assets.sourceRunId, runId), eq(assets.sourceSlotIndex, slotIndex)));
      return row ? toAsset(row) : null;
    },
    async findDerivedByRun(ownerId: UserId, runId: RunId) {
      const rows = await db
        .select()
        .from(assets)
        .where(
          and(
            eq(assets.userId, ownerId),
            eq(assets.sourceRunId, runId),
            isNull(assets.sourceSlotIndex),
            isNull(assets.archivedAt),
          ),
        )
        .orderBy(asc(assets.createdAt), asc(assets.id));
      return rows.map(toAsset);
    },
    async findById(id: AssetId) {
      const [row] = await db.select().from(assets).where(eq(assets.id, id));
      return row ? toAsset(row) : null;
    },
    async findManyOwnedById(ownerId: UserId, ids: readonly AssetId[]) {
      if (ids.length === 0) return [];
      const rows = await db
        .select()
        .from(assets)
        .where(and(eq(assets.userId, ownerId), inArray(assets.id, ids)));
      return rows.map(toAsset);
    },
    async save(tx, asset) {
      const executor = toDbTransaction(tx);
      const { id: _id, userId: _userId, createdAt: _createdAt, ...changes } = assetRow(asset);
      await executor.update(assets).set(changes).where(eq(assets.id, asset.id));
    },
    async findExpiredBatch(cutoff: Date, limit: number) {
      const rows = await db
        .select()
        .from(assets)
        .where(and(isNotNull(assets.expiresAt), lte(assets.expiresAt, cutoff)))
        .orderBy(asc(assets.expiresAt))
        .limit(limit);
      return rows.map(toAsset);
    },
    async listBlobKeysForOwner(ownerId) {
      const rows = await db
        .select({ id: assets.id, objectKey: assets.objectKey, thumbnailStatus: assets.thumbnailStatus })
        .from(assets)
        .where(and(eq(assets.userId, ownerId), isNull(assets.archivedAt)));
      return rows.flatMap((row) =>
        row.thumbnailStatus === 'ready'
          ? [row.objectKey, buildThumbnailObjectKey(ownerId, row.id as AssetId)]
          : [row.objectKey],
      );
    },
    async hardDelete(id: AssetId) {
      try {
        const deleted = await db.delete(assets).where(eq(assets.id, id)).returning({ id: assets.id });
        return deleted.length > 0 ? 'deleted' : 'missing';
      } catch (error) {
        if (isForeignKeyViolation(error)) return 'referenced';
        throw error;
      }
    },
    async listNonArchived(filter): Promise<Page<Asset>> {
      const after = filter.cursor === undefined ? undefined : decodeCursor(filter.cursor);
      type Row = AssetRow & {
        createdAtText: string;
      };
      const rows: Row[] = await db
        .select({ ...getColumns(assets), createdAtText: sql<string>`${assets.createdAt}::text` })
        .from(assets)
        .where(
          and(
            isNull(assets.archivedAt),
            after === undefined
              ? undefined
              : sql`(${assets.createdAt}, ${assets.id}) < (${after.createdAt}::timestamptz, ${after.id}::uuid)`,
          ),
        )
        .orderBy(desc(assets.createdAt), desc(assets.id))
        .limit(filter.limit + 1);
      const pageRows = rows.slice(0, filter.limit);
      const last = pageRows.at(-1);
      return {
        items: pageRows.map(toAsset),
        nextCursor:
          rows.length > filter.limit && last ? encodeCursor({ createdAt: last.createdAtText, id: last.id }) : null,
      };
    },
    async listAdmin(filter: AdminAssetFilter): Promise<Page<Asset>> {
      const after = filter.cursor === undefined ? undefined : decodeCursor(filter.cursor);
      type Row = AssetRow & {
        createdAtText: string;
      };
      const rows: Row[] = await db
        .select({ ...getColumns(assets), createdAtText: sql<string>`${assets.createdAt}::text` })
        .from(assets)
        .where(
          and(
            ...adminConditions(filter),
            after === undefined
              ? undefined
              : sql`(${assets.createdAt}, ${assets.id}) < (${after.createdAt}::timestamptz, ${after.id}::uuid)`,
          ),
        )
        .orderBy(desc(assets.createdAt), desc(assets.id))
        .limit(filter.limit + 1);
      const pageRows = rows.slice(0, filter.limit);
      const last = pageRows.at(-1);
      return {
        items: pageRows.map(toAsset),
        nextCursor:
          rows.length > filter.limit && last ? encodeCursor({ createdAt: last.createdAtText, id: last.id }) : null,
      };
    },
    async countAdmin(filter) {
      const [row] = await db
        .select({ count: count() })
        .from(assets)
        .where(and(...adminConditions(filter)));
      return row?.count ?? 0;
    },
    async listAllKeys() {
      const rows = await db
        .select({ objectKey: assets.objectKey, ownerId: assets.userId, archived: assets.archivedAt })
        .from(assets);
      return rows.map((row) => ({
        objectKey: row.objectKey,
        ownerId: row.ownerId as UserId,
        archived: row.archived !== null,
      }));
    },
    async countAll() {
      const [row] = await db.select({ count: count(), totalBytes: sum(assets.sizeBytes) }).from(assets);
      return { count: row?.count ?? 0, totalBytes: Number(row?.totalBytes ?? 0) };
    },
    async countForOwnerByPurpose(ownerId) {
      const rows = await db
        .select({ purpose: assets.purpose, count: count() })
        .from(assets)
        .where(and(eq(assets.userId, ownerId), isNull(assets.archivedAt)))
        .groupBy(assets.purpose);
      return new Map(rows.map((row) => [row.purpose as AssetPurpose, row.count]));
    },
    async findThumbnailBackfillBatch(filter): Promise<Page<Asset>> {
      const after = filter.cursor === undefined ? undefined : decodeCursor(filter.cursor);
      type Row = AssetRow & {
        createdAtText: string;
      };
      const rows: Row[] = await db
        .select({ ...getColumns(assets), createdAtText: sql<string>`${assets.createdAt}::text` })
        .from(assets)
        .where(
          and(
            isNull(assets.archivedAt),
            eq(assets.mediaType, 'image'),
            eq(assets.thumbnailStatus, 'none'),
            after === undefined
              ? undefined
              : sql`(${assets.createdAt}, ${assets.id}) > (${after.createdAt}::timestamptz, ${after.id}::uuid)`,
          ),
        )
        .orderBy(asc(assets.createdAt), asc(assets.id))
        .limit(filter.limit + 1);
      const pageRows = rows.slice(0, filter.limit);
      const last = pageRows.at(-1);
      return {
        items: pageRows.map(toAsset),
        nextCursor:
          rows.length > filter.limit && last ? encodeCursor({ createdAt: last.createdAtText, id: last.id }) : null,
      };
    },
  };
}
type AssetRow = typeof assets.$inferSelect;
function toAsset(row: AssetRow): Asset {
  return {
    id: row.id as AssetId,
    ownerId: row.userId as UserId,
    mediaType: row.mediaType as MediaType,
    origin: row.origin as AssetOrigin,
    purpose: row.purpose as AssetPurpose,
    sourceRunId: row.sourceRunId as RunId | null,
    sourceSlotIndex: row.sourceSlotIndex,
    derivedFromAssetId: row.derivedFromAssetId as AssetId | null,
    objectKey: row.objectKey,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    width: row.width,
    height: row.height,
    durationMs: row.durationMs,
    name: row.name,
    originalFileName: row.originalFileName,
    thumbnailStatus: row.thumbnailStatus as ThumbnailStatus,
    expiresAt: row.expiresAt,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
  };
}
function assetRow(asset: Asset): typeof assets.$inferInsert {
  return {
    id: asset.id,
    userId: asset.ownerId,
    mediaType: asset.mediaType,
    origin: asset.origin,
    purpose: asset.purpose,
    sourceRunId: asset.sourceRunId,
    sourceSlotIndex: asset.sourceSlotIndex,
    derivedFromAssetId: asset.derivedFromAssetId,
    objectKey: asset.objectKey,
    contentType: asset.contentType,
    sizeBytes: asset.sizeBytes,
    width: asset.width,
    height: asset.height,
    durationMs: asset.durationMs,
    name: asset.name,
    originalFileName: asset.originalFileName,
    thumbnailStatus: asset.thumbnailStatus,
    expiresAt: asset.expiresAt,
    archivedAt: asset.archivedAt,
    createdAt: asset.createdAt,
  };
}
function adminConditions(filter: Omit<AdminAssetFilter, 'cursor' | 'limit'>): (SQL | undefined)[] {
  return [
    isNull(assets.archivedAt),
    filter.ownerId === undefined
      ? filter.ownerIds === undefined
        ? undefined
        : inArray(assets.userId, [...filter.ownerIds])
      : eq(assets.userId, filter.ownerId),
    filter.mediaType === undefined ? undefined : eq(assets.mediaType, filter.mediaType),
    filter.origin === undefined ? undefined : eq(assets.origin, filter.origin),
    filter.purpose === undefined ? undefined : eq(assets.purpose, filter.purpose),
    filter.since === undefined ? undefined : gte(assets.createdAt, filter.since),
  ];
}
function isUniqueViolation(error: unknown, constraint: string): boolean {
  const cause = error instanceof Error && error.cause !== undefined ? error.cause : error;
  return (
    typeof cause === 'object' &&
    cause !== null &&
    'code' in cause &&
    cause.code === '23505' &&
    'constraint' in cause &&
    cause.constraint === constraint
  );
}
function isForeignKeyViolation(error: unknown): boolean {
  const cause = error instanceof Error && error.cause !== undefined ? error.cause : error;
  return typeof cause === 'object' && cause !== null && 'code' in cause && cause.code === '23503';
}
