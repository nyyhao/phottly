import type { UploadModerationPort } from '@/server/contexts/media';
import type { makeCheckUpload } from '@/server/contexts/moderation';
export type MediaModerationAdapterDeps = {
  readonly checkUpload: ReturnType<typeof makeCheckUpload>;
};
export function makeMediaUploadModerationPort(deps: MediaModerationAdapterDeps): UploadModerationPort {
  return {
    checkUpload: (check) =>
      deps.checkUpload({ userId: check.ownerId, purpose: check.purpose, content: check.content }),
  };
}
