import { THUMBNAIL_WIDTH_PX } from '../domain/asset';
import type { ThumbnailStatus } from '../domain/vocabulary';
import type { BlobStore, ImageProcessor } from './ports';
export async function tryGenerateThumbnail(
  deps: {
    readonly imageProcessor: ImageProcessor;
    readonly blobStore: BlobStore;
  },
  thumbnailKey: string,
  content: {
    readonly bytes: Uint8Array;
    readonly contentType: string;
  },
): Promise<ThumbnailStatus> {
  try {
    const thumbnail = await deps.imageProcessor.thumbnail(content.bytes, THUMBNAIL_WIDTH_PX);
    await deps.blobStore.put(thumbnailKey, thumbnail.bytes, thumbnail.contentType);
    return 'ready';
  } catch {
    return 'failed';
  }
}
