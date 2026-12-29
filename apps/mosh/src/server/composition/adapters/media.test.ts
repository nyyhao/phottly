import { describe, expect, it, vi } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { makeMediaUploadModerationPort } from './media';
describe('makeMediaUploadModerationPort', () => {
  it('renames ownerId to userId, the one field moderation calls differently', async () => {
    const checkUpload = vi.fn().mockResolvedValue(undefined);
    const port = makeMediaUploadModerationPort({ checkUpload });
    const content = { bytes: new Uint8Array([1]), contentType: 'image/png' };
    await port.checkUpload({ ownerId: 'owner-1' as UserId, purpose: 'face', content });
    expect(checkUpload).toHaveBeenCalledWith({ userId: 'owner-1', purpose: 'face', content });
  });
});
