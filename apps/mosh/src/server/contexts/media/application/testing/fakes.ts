import { Readable } from 'node:stream';
import { decodeCursor, encodeCursor, type Cursor, type Page } from '@/server/kernel/application/cursor';
import type { Transaction } from '@/server/kernel/application/ports';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import type { Asset } from '../../domain/asset';
import { buildThumbnailObjectKey } from '../../domain/object-key';
import type { AssetPurpose } from '../../domain/vocabulary';
import type {
  AdminAssetFilter,
  AssetLibraryFilter,
  AssetLibraryItem,
  AssetLibraryQueries,
  AssetRepository,
  BlobObjectHead,
  BlobStore,
  ImageProcessor,
  PresignGetOptions,
  UploadModerationPort,
} from '../ports';
export function inMemoryAssets(
  options: {
    isReferenced?: (id: AssetId) => boolean;
  } = {},
): AssetRepository & {
  all(): readonly Asset[];
} {
  const byId = new Map<AssetId, Asset>();
  return {
    all: () => [...byId.values()],
    insert: async (_tx: Transaction, asset: Asset) => {
      byId.set(asset.id, asset);
    },
    insertGeneratedOutput: async (_tx: Transaction, asset: Asset) => {
      const existing = [...byId.values()].find(
        (candidate) =>
          candidate.sourceRunId === asset.sourceRunId && candidate.sourceSlotIndex === asset.sourceSlotIndex,
      );
      if (existing) return existing;
      byId.set(asset.id, asset);
      return asset;
    },
    findBySourceSlot: async (runId: RunId, slotIndex: number) =>
      [...byId.values()].find((asset) => asset.sourceRunId === runId && asset.sourceSlotIndex === slotIndex) ??
      null,
    findDerivedByRun: async (ownerId: UserId, runId: RunId) =>
      [...byId.values()]
        .filter(
          (asset) =>
            asset.ownerId === ownerId &&
            asset.sourceRunId === runId &&
            asset.sourceSlotIndex === null &&
            asset.archivedAt === null,
        )
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || (a.id < b.id ? -1 : 1)),
    findById: async (id: AssetId) => byId.get(id) ?? null,
    findManyOwnedById: async (ownerId: UserId, ids: readonly AssetId[]) =>
      [...byId.values()].filter((asset) => asset.ownerId === ownerId && ids.includes(asset.id)),
    save: async (_tx: Transaction, asset: Asset) => {
      byId.set(asset.id, asset);
    },
    findExpiredBatch: async (cutoff: Date, limit: number) =>
      [...byId.values()]
        .filter((asset) => asset.expiresAt !== null && asset.expiresAt.getTime() <= cutoff.getTime())
        .sort((a, b) => a.expiresAt!.getTime() - b.expiresAt!.getTime())
        .slice(0, limit),
    listBlobKeysForOwner: async (ownerId: UserId) =>
      [...byId.values()]
        .filter((asset) => asset.ownerId === ownerId && asset.archivedAt === null)
        .flatMap((asset) =>
          asset.thumbnailStatus === 'ready'
            ? [asset.objectKey, buildThumbnailObjectKey(ownerId, asset.id)]
            : [asset.objectKey],
        ),
    hardDelete: async (id: AssetId) => {
      if (!byId.has(id)) return 'missing';
      if (options.isReferenced?.(id)) return 'referenced';
      byId.delete(id);
      return 'deleted';
    },
    listNonArchived: async (filter): Promise<Page<Asset>> => {
      const sorted = [...byId.values()]
        .filter((asset) => asset.archivedAt === null)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1));
      const eligible = filter.cursor
        ? sorted.filter((asset) => isAfterAssetCursor(asset, decodeCursor(filter.cursor!)))
        : sorted;
      const items = eligible.slice(0, filter.limit);
      const last = items.at(-1);
      return {
        items,
        nextCursor:
          eligible.length > filter.limit && last
            ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id })
            : null,
      };
    },
    listAdmin: async (filter: AdminAssetFilter): Promise<Page<Asset>> => {
      const sorted = [...byId.values()]
        .filter((asset) => matchesAdminFilter(asset, filter))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1));
      const eligible = filter.cursor
        ? sorted.filter((asset) => isAfterAssetCursor(asset, decodeCursor(filter.cursor!)))
        : sorted;
      const items = eligible.slice(0, filter.limit);
      const last = items.at(-1);
      return {
        items,
        nextCursor:
          eligible.length > filter.limit && last
            ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id })
            : null,
      };
    },
    countAdmin: async (filter) => [...byId.values()].filter((asset) => matchesAdminFilter(asset, filter)).length,
    listAllKeys: async () =>
      [...byId.values()].map((asset) => ({
        objectKey: asset.objectKey,
        ownerId: asset.ownerId,
        archived: asset.archivedAt !== null,
      })),
    countAll: async () => {
      const rows = [...byId.values()];
      return { count: rows.length, totalBytes: rows.reduce((sum, asset) => sum + (asset.sizeBytes ?? 0), 0) };
    },
    countForOwnerByPurpose: async (ownerId: UserId) => {
      const counts = new Map<AssetPurpose, number>();
      for (const asset of byId.values()) {
        if (asset.ownerId !== ownerId || asset.archivedAt !== null) continue;
        counts.set(asset.purpose, (counts.get(asset.purpose) ?? 0) + 1);
      }
      return counts;
    },
    findThumbnailBackfillBatch: async (filter): Promise<Page<Asset>> => {
      const sorted = [...byId.values()]
        .filter(
          (asset) => asset.archivedAt === null && asset.mediaType === 'image' && asset.thumbnailStatus === 'none',
        )
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || (a.id < b.id ? -1 : 1));
      const eligible = filter.cursor
        ? sorted.filter((asset) => isAfterAssetCursorAsc(asset, decodeCursor(filter.cursor!)))
        : sorted;
      const items = eligible.slice(0, filter.limit);
      const last = items.at(-1);
      return {
        items,
        nextCursor:
          eligible.length > filter.limit && last
            ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id })
            : null,
      };
    },
  };
}
function isAfterAssetCursor(candidate: Asset, cursor: Cursor): boolean {
  const cursorTime = new Date(cursor.createdAt).getTime();
  const time = candidate.createdAt.getTime();
  if (time !== cursorTime) return time < cursorTime;
  return candidate.id < cursor.id;
}
function isAfterAssetCursorAsc(candidate: Asset, cursor: Cursor): boolean {
  const cursorTime = new Date(cursor.createdAt).getTime();
  const time = candidate.createdAt.getTime();
  if (time !== cursorTime) return time > cursorTime;
  return candidate.id > cursor.id;
}
export function inMemoryAssetLibrary(seed: readonly AssetLibraryItem[] = []): AssetLibraryQueries {
  const items = [...seed];
  return {
    list: async (ownerId: UserId, filter: AssetLibraryFilter): Promise<Page<AssetLibraryItem>> => {
      const matching = items
        .filter(
          (item) =>
            item.ownerId === ownerId &&
            item.archivedAt === null &&
            item.mediaType !== 'json' &&
            (filter.mediaType === undefined || item.mediaType === filter.mediaType) &&
            (filter.origin === undefined || item.origin === filter.origin) &&
            (filter.mode === undefined || item.mode === filter.mode) &&
            (filter.surface === undefined || item.surface === filter.surface) &&
            (filter.since === undefined || item.createdAt >= filter.since),
        )
        .sort(compareNewestFirst);
      return paginate(matching, filter);
    },
  };
}
function compareNewestFirst(a: AssetLibraryItem, b: AssetLibraryItem): number {
  const byTime = b.createdAt.getTime() - a.createdAt.getTime();
  if (byTime !== 0) return byTime;
  return a.id > b.id ? -1 : a.id < b.id ? 1 : 0;
}
function isAfterCursor(candidate: AssetLibraryItem, cursor: Cursor): boolean {
  const cursorTime = new Date(cursor.createdAt).getTime();
  const time = candidate.createdAt.getTime();
  if (time !== cursorTime) return time < cursorTime;
  return candidate.id < cursor.id;
}
function paginate(
  sorted: readonly AssetLibraryItem[],
  page: {
    cursor?: string;
    limit: number;
  },
): Page<AssetLibraryItem> {
  const eligible = page.cursor ? sorted.filter((item) => isAfterCursor(item, decodeCursor(page.cursor!))) : sorted;
  const items = eligible.slice(0, page.limit);
  const last = items.at(-1);
  const nextCursor =
    eligible.length > page.limit && last
      ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id })
      : null;
  return { items, nextCursor };
}
export function inMemoryBlobStore(): BlobStore & {
  objects: Map<
    string,
    {
      body: Uint8Array;
      contentType: string;
    }
  >;
} {
  const objects = new Map<
    string,
    {
      body: Uint8Array;
      contentType: string;
    }
  >();
  return {
    objects,
    put: async (key: string, body: Uint8Array, contentType: string) => {
      objects.set(key, { body, contentType });
    },
    getBytes: async (key: string) => {
      const object = objects.get(key);
      if (!object) throw new Error(`No such object: ${key}`);
      return object.body;
    },
    getStream: async (key: string) => {
      const object = objects.get(key);
      if (!object) throw new Error(`No such object: ${key}`);
      return Readable.from(Buffer.from(object.body));
    },
    delete: async (key: string) => {
      objects.delete(key);
    },
    presignGet: async (key: string, ttlSeconds: number, options?: PresignGetOptions) =>
      `https://blob.example/${key}?ttl=${ttlSeconds}${options?.signedAt ? `&signedAt=${options.signedAt.toISOString()}` : ''}`,
    head: async (key: string): Promise<BlobObjectHead | null> => {
      const object = objects.get(key);
      return object ? { contentType: object.contentType, sizeBytes: object.body.byteLength } : null;
    },
    list: async (prefix: string | undefined, limit: number) => {
      const listed = [...objects.entries()]
        .filter(([key]) => prefix === undefined || key.startsWith(prefix))
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, o]) => ({ key, sizeBytes: o.body.byteLength, lastModified: new Date(0) }));
      return { objects: listed.slice(0, limit), truncated: listed.length > limit };
    },
  };
}
export function fakeImageProcessor(
  options: {
    dimensions?: {
      width: number;
      height: number;
    } | null;
    failThumbnail?: boolean;
  } = {},
): ImageProcessor {
  const dimensions = options.dimensions === undefined ? { width: 512, height: 512 } : options.dimensions;
  return {
    metadata: async () => dimensions,
    stripExifRotate: async (bytes: Uint8Array, contentType: string) => ({ bytes, contentType }),
    thumbnail: async () => {
      if (options.failThumbnail) throw new Error('Thumbnail generation failed.');
      return { bytes: new Uint8Array([1, 2, 3]), contentType: 'image/webp' };
    },
  };
}
function matchesAdminFilter(asset: Asset, filter: Omit<AdminAssetFilter, 'cursor' | 'limit'>): boolean {
  if (asset.archivedAt !== null) return false;
  if (filter.ownerId !== undefined) return asset.ownerId === filter.ownerId;
  if (filter.ownerIds !== undefined && !filter.ownerIds.includes(asset.ownerId)) return false;
  if (filter.mediaType !== undefined && asset.mediaType !== filter.mediaType) return false;
  if (filter.origin !== undefined && asset.origin !== filter.origin) return false;
  if (filter.purpose !== undefined && asset.purpose !== filter.purpose) return false;
  if (filter.since !== undefined && asset.createdAt.getTime() < filter.since.getTime()) return false;
  return true;
}
export type UploadModerationCheck = {
  readonly ownerId: UserId;
  readonly purpose: string;
};
export function fakeUploadModeration(
  options: {
    blocked?: boolean;
  } = {},
): UploadModerationPort & {
  checks: UploadModerationCheck[];
} {
  const checks: UploadModerationCheck[] = [];
  return {
    checks,
    checkUpload: async ({ ownerId, purpose }) => {
      checks.push({ ownerId, purpose });
      if (options.blocked)
        throw new AppError('forbidden', 'moderation.upload_refused', 'This upload was refused.');
    },
  };
}
