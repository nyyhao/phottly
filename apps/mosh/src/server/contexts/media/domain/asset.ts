import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import { invalidAsset } from './errors';
import type { AssetOrigin, AssetPurpose, MediaType, ThumbnailStatus, UploadablePurpose } from './vocabulary';
export type Asset = {
  readonly id: AssetId;
  readonly ownerId: UserId;
  readonly mediaType: MediaType;
  readonly origin: AssetOrigin;
  readonly purpose: AssetPurpose;
  readonly sourceRunId: RunId | null;
  readonly sourceSlotIndex: number | null;
  readonly derivedFromAssetId: AssetId | null;
  readonly objectKey: string;
  readonly contentType: string;
  readonly sizeBytes: number | null;
  readonly width: number | null;
  readonly height: number | null;
  readonly durationMs: number | null;
  readonly name: string | null;
  readonly originalFileName: string | null;
  readonly thumbnailStatus: ThumbnailStatus;
  readonly expiresAt: Date | null;
  readonly archivedAt: Date | null;
  readonly createdAt: Date;
};
export const THUMBNAIL_WIDTH_PX = 512;
export const MAX_NAME_LENGTH = 140;
export function isExpired(asset: Pick<Asset, 'expiresAt'>, now: Date): boolean {
  return asset.expiresAt !== null && asset.expiresAt.getTime() <= now.getTime();
}
export function isUsable(asset: Pick<Asset, 'archivedAt' | 'expiresAt'>, now: Date): boolean {
  return asset.archivedAt === null && !isExpired(asset, now);
}
export type CreateUploadedAssetInput = {
  readonly id: AssetId;
  readonly ownerId: UserId;
  readonly mediaType: MediaType;
  readonly purpose: UploadablePurpose;
  readonly objectKey: string;
  readonly contentType: string;
  readonly sizeBytes: number;
  readonly width: number | null;
  readonly height: number | null;
  readonly name: string | null;
  readonly originalFileName: string | null;
  readonly thumbnailStatus: ThumbnailStatus;
  readonly expiresAt: Date | null;
  readonly createdAt: Date;
};
export function createUploadedAsset(input: CreateUploadedAssetInput): Asset {
  return {
    id: input.id,
    ownerId: input.ownerId,
    mediaType: input.mediaType,
    origin: 'upload',
    purpose: input.purpose,
    sourceRunId: null,
    sourceSlotIndex: null,
    derivedFromAssetId: null,
    objectKey: input.objectKey,
    contentType: input.contentType,
    sizeBytes: input.sizeBytes,
    width: input.width,
    height: input.height,
    durationMs: null,
    name: normalizeName(input.name),
    originalFileName: input.originalFileName,
    thumbnailStatus: input.thumbnailStatus,
    expiresAt: input.expiresAt,
    archivedAt: null,
    createdAt: input.createdAt,
  };
}
export type CreateGeneratedAssetInput = {
  readonly id: AssetId;
  readonly ownerId: UserId;
  readonly mediaType: MediaType;
  readonly sourceRunId: RunId;
  readonly sourceSlotIndex: number | null;
  readonly derivedFromAssetId: AssetId | null;
  readonly objectKey: string;
  readonly contentType: string;
  readonly sizeBytes: number;
  readonly width: number | null;
  readonly height: number | null;
  readonly durationMs: number | null;
  readonly thumbnailStatus: ThumbnailStatus;
  readonly expiresAt: Date | null;
  readonly createdAt: Date;
};
export function createGeneratedAsset(input: CreateGeneratedAssetInput): Asset {
  if (input.sourceSlotIndex !== null && input.sourceSlotIndex < 0) {
    throw invalidAsset('A slot index cannot be negative.', { sourceSlotIndex: input.sourceSlotIndex });
  }
  return {
    id: input.id,
    ownerId: input.ownerId,
    mediaType: input.mediaType,
    origin: 'generation',
    purpose: 'output',
    sourceRunId: input.sourceRunId,
    sourceSlotIndex: input.sourceSlotIndex,
    derivedFromAssetId: input.derivedFromAssetId,
    objectKey: input.objectKey,
    contentType: input.contentType,
    sizeBytes: input.sizeBytes,
    width: input.width,
    height: input.height,
    durationMs: input.durationMs,
    name: null,
    originalFileName: null,
    thumbnailStatus: input.thumbnailStatus,
    expiresAt: input.expiresAt,
    archivedAt: null,
    createdAt: input.createdAt,
  };
}
function normalizeName(name: string | null): string | null {
  if (name === null) return null;
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw invalidAsset('A name cannot be blank.');
  }
  if (trimmed.length > MAX_NAME_LENGTH) {
    throw invalidAsset(`A name cannot be longer than ${MAX_NAME_LENGTH} characters.`, { length: trimmed.length });
  }
  return trimmed;
}
export function rename(asset: Asset, name: string | null): Asset {
  return { ...asset, name: normalizeName(name) };
}
export function archive(asset: Asset, now: Date): Asset {
  return asset.archivedAt === null ? { ...asset, archivedAt: now } : asset;
}
export function withThumbnailStatus(asset: Asset, thumbnailStatus: ThumbnailStatus): Asset {
  return { ...asset, thumbnailStatus };
}
