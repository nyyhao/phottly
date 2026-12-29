import { and, desc, eq, getColumns, gte, ne, sql } from 'drizzle-orm';
import { decodeCursor, encodeCursor, type Page } from '@/server/kernel/application/cursor';
import type { AssetId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import type { AssetLibraryFilter, AssetLibraryItem, AssetLibraryQueries } from '../../application/ports';
import type { AssetOrigin, AssetPurpose, MediaType, ThumbnailStatus } from '../../domain/vocabulary';
import { assetLibrary } from './schema';
export function createAssetLibraryQueries(db: Database): AssetLibraryQueries {
  return {
    async list(ownerId: UserId, filter: AssetLibraryFilter): Promise<Page<AssetLibraryItem>> {
      const after = filter.cursor === undefined ? undefined : decodeCursor(filter.cursor);
      type Row = typeof assetLibrary.$inferSelect & {
        createdAtText: string;
      };
      const rows: Row[] = await db
        .select({ ...getColumns(assetLibrary), createdAtText: sql<string>`${assetLibrary.createdAt}::text` })
        .from(assetLibrary)
        .where(
          and(
            eq(assetLibrary.userId, ownerId),
            ne(assetLibrary.mediaType, 'json'),
            filter.mediaType === undefined ? undefined : eq(assetLibrary.mediaType, filter.mediaType),
            filter.origin === undefined ? undefined : eq(assetLibrary.origin, filter.origin),
            filter.purpose === undefined ? undefined : eq(assetLibrary.purpose, filter.purpose),
            filter.mode === undefined ? undefined : eq(assetLibrary.mode, filter.mode),
            filter.surface === undefined ? undefined : eq(assetLibrary.surface, filter.surface),
            filter.since === undefined ? undefined : gte(assetLibrary.createdAt, filter.since),
            after === undefined
              ? undefined
              : sql`(${assetLibrary.createdAt}, ${assetLibrary.id}) < (${after.createdAt}::timestamptz, ${after.id}::uuid)`,
          ),
        )
        .orderBy(desc(assetLibrary.createdAt), desc(assetLibrary.id))
        .limit(filter.limit + 1);
      const pageRows = rows.slice(0, filter.limit);
      const last = pageRows.at(-1);
      return {
        items: pageRows.map(toItem),
        nextCursor:
          rows.length > filter.limit && last ? encodeCursor({ createdAt: last.createdAtText, id: last.id }) : null,
      };
    },
  };
}
function toItem(row: typeof assetLibrary.$inferSelect): AssetLibraryItem {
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
    mode: row.mode,
    surface: row.surface,
    subjectPersonaId: row.subjectPersonaId as PersonaId | null,
  };
}
