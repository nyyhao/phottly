import type { Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import { createGeneratedAsset } from '../domain/asset';
import { buildObjectKey, buildThumbnailObjectKey } from '../domain/object-key';
import { computeExpiresAt } from '../domain/retention';
import type { MediaType } from '../domain/vocabulary';
import { tryGenerateThumbnail } from './generate-thumbnail';
import type { AssetRepository, BlobStore, ImageProcessor } from './ports';
export type StoreGeneratedOutputCommand = {
  readonly ownerId: UserId;
  readonly runId: RunId;
  readonly slotIndex: number;
  readonly mediaType: MediaType;
  readonly content: {
    readonly bytes: Uint8Array;
    readonly contentType: string;
  };
};
export type StoreGeneratedOutputDeps = {
  readonly uow: UnitOfWork;
  readonly assets: AssetRepository;
  readonly blobStore: BlobStore;
  readonly imageProcessor: ImageProcessor;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeStoreGeneratedOutput =
  (deps: StoreGeneratedOutputDeps) =>
  async (command: StoreGeneratedOutputCommand): Promise<AssetId> => {
    const existing = await deps.assets.findBySourceSlot(command.runId, command.slotIndex);
    if (existing) return existing.id;
    const id = deps.ids.newId() as AssetId;
    const objectKey = buildObjectKey(command.ownerId, id, command.content.contentType);
    await deps.blobStore.put(objectKey, command.content.bytes, command.content.contentType);
    const [dimensions, thumbnailStatus] = await Promise.all([
      command.mediaType === 'image' ? deps.imageProcessor.metadata(command.content.bytes) : Promise.resolve(null),
      command.mediaType === 'image'
        ? tryGenerateThumbnail(deps, buildThumbnailObjectKey(command.ownerId, id), command.content)
        : Promise.resolve('none' as const),
    ]);
    const now = deps.clock.now();
    const asset = createGeneratedAsset({
      id,
      ownerId: command.ownerId,
      mediaType: command.mediaType,
      sourceRunId: command.runId,
      sourceSlotIndex: command.slotIndex,
      derivedFromAssetId: null,
      objectKey,
      contentType: command.content.contentType,
      sizeBytes: command.content.bytes.byteLength,
      width: dimensions?.width ?? null,
      height: dimensions?.height ?? null,
      durationMs: null,
      thumbnailStatus,
      expiresAt: computeExpiresAt('output', 'generation', now),
      createdAt: now,
    });
    const stored = await deps.uow.run((tx) => deps.assets.insertGeneratedOutput(tx, asset));
    return stored.id;
  };
