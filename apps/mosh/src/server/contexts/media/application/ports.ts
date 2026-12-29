import type { Readable } from 'node:stream';
import type { Page } from '@/server/kernel/application/cursor';
import type { Transaction } from '@/server/kernel/application/ports';
import type { AssetId, PersonaId, RunId, UserId } from '@/server/kernel/domain/brand';
import type { Asset } from '../domain/asset';
import type { AssetOrigin, AssetPurpose, MediaType } from '../domain/vocabulary';
export type BlobObjectHead = {
  readonly contentType: string;
  readonly sizeBytes: number;
};
export type BlobObject = {
  readonly key: string;
  readonly sizeBytes: number;
  readonly lastModified: Date;
};
export type PresignGetOptions = {
  readonly signedAt?: Date;
  readonly cacheControl?: string;
};
export interface BlobStore {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  getBytes(key: string): Promise<Uint8Array>;
  getStream(key: string): Promise<Readable>;
  delete(key: string): Promise<void>;
  presignGet(key: string, ttlSeconds: number, options?: PresignGetOptions): Promise<string>;
  head(key: string): Promise<BlobObjectHead | null>;
  list(
    prefix: string | undefined,
    limit: number,
  ): Promise<{
    readonly objects: readonly BlobObject[];
    readonly truncated: boolean;
  }>;
}
export interface ImageProcessor {
  metadata(bytes: Uint8Array): Promise<{
    width: number;
    height: number;
  } | null>;
  stripExifRotate(
    bytes: Uint8Array,
    contentType: string,
  ): Promise<{
    bytes: Uint8Array;
    contentType: string;
  }>;
  thumbnail(
    bytes: Uint8Array,
    width: number,
  ): Promise<{
    bytes: Uint8Array;
    contentType: string;
  }>;
}
export interface UploadModerationPort {
  checkUpload(check: {
    readonly ownerId: UserId;
    readonly purpose: AssetPurpose;
    readonly content: {
      readonly bytes: Uint8Array;
      readonly contentType: string;
    };
  }): Promise<void>;
}
export interface AssetRepository {
  insert(tx: Transaction, asset: Asset): Promise<void>;
  insertGeneratedOutput(tx: Transaction, asset: Asset): Promise<Asset>;
  findBySourceSlot(runId: RunId, slotIndex: number): Promise<Asset | null>;
  findDerivedByRun(ownerId: UserId, runId: RunId): Promise<readonly Asset[]>;
  findById(id: AssetId): Promise<Asset | null>;
  findManyOwnedById(ownerId: UserId, ids: readonly AssetId[]): Promise<readonly Asset[]>;
  save(tx: Transaction, asset: Asset): Promise<void>;
  findExpiredBatch(cutoff: Date, limit: number): Promise<readonly Asset[]>;
  listBlobKeysForOwner(ownerId: UserId): Promise<readonly string[]>;
  hardDelete(id: AssetId): Promise<'deleted' | 'missing' | 'referenced'>;
  listNonArchived(filter: { readonly cursor?: string; readonly limit: number }): Promise<Page<Asset>>;
  listAdmin(filter: AdminAssetFilter): Promise<Page<Asset>>;
  countAdmin(filter: Omit<AdminAssetFilter, 'cursor' | 'limit'>): Promise<number>;
  listAllKeys(): Promise<
    readonly {
      readonly objectKey: string;
      readonly ownerId: UserId;
      readonly archived: boolean;
    }[]
  >;
  countAll(): Promise<{
    readonly count: number;
    readonly totalBytes: number;
  }>;
  countForOwnerByPurpose(ownerId: UserId): Promise<ReadonlyMap<AssetPurpose, number>>;
  findThumbnailBackfillBatch(filter: { readonly cursor?: string; readonly limit: number }): Promise<Page<Asset>>;
}
export type AdminAssetFilter = {
  readonly ownerId?: UserId;
  readonly ownerIds?: readonly UserId[];
  readonly mediaType?: MediaType;
  readonly origin?: AssetOrigin;
  readonly purpose?: AssetPurpose;
  readonly since?: Date;
  readonly cursor?: string;
  readonly limit: number;
};
export type AssetLibraryItem = Asset & {
  readonly mode: string | null;
  readonly surface: string | null;
  readonly subjectPersonaId: PersonaId | null;
};
export type AssetLibraryFilter = {
  readonly mediaType?: MediaType;
  readonly origin?: AssetOrigin;
  readonly purpose?: AssetPurpose;
  readonly mode?: string;
  readonly surface?: string;
  readonly since?: Date;
  readonly cursor?: string;
  readonly limit: number;
};
export interface AssetLibraryQueries {
  list(ownerId: UserId, filter: AssetLibraryFilter): Promise<Page<AssetLibraryItem>>;
}
