import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { makeAssertMayUploadFaces } from '@/server/contexts/accounts';
import type { createRunsCleanup } from '@/server/contexts/generation/infrastructure/db/runs-cleanup';
import type { createStudioActivityQuery } from '@/server/contexts/generation/infrastructure/db/studio-activity';
import type { makeArchiveAsset, makeFindUsableAssets, makeUploadAsset } from '@/server/contexts/media';
import type {
  AccountGuardsPort,
  MediaAssetsPort,
  RunsCleanupPort,
  StudioActivityPort,
} from '@/server/contexts/personas';
export type PersonasMediaAdapterDeps = {
  readonly uploadAsset: ReturnType<typeof makeUploadAsset>;
  readonly archiveAsset: ReturnType<typeof makeArchiveAsset>;
  readonly findUsableAssets: ReturnType<typeof makeFindUsableAssets>;
};
function actorFor(ownerId: UserId): Actor {
  return { kind: 'user', userId: ownerId, isAdmin: false };
}
export function makePersonasMediaAssetsPort(deps: PersonasMediaAdapterDeps): MediaAssetsPort {
  return {
    async uploadFace(ownerId, upload) {
      const asset = await deps.uploadAsset(actorFor(ownerId), {
        purpose: 'face',
        bytes: upload.bytes,
        contentType: upload.contentType,
        originalFileName: upload.originalFileName,
      });
      return asset.id;
    },
    async findUsable(ownerId, assetIds) {
      const usable = await deps.findUsableAssets(ownerId, assetIds);
      return new Set(usable.map((asset) => asset.id));
    },
    async archive(ownerId, assetId) {
      await deps.archiveAsset(actorFor(ownerId), assetId);
    },
  };
}
export type PersonasStudioActivityAdapterDeps = {
  readonly latestActivity: ReturnType<typeof createStudioActivityQuery>;
};
export function makePersonasStudioActivityPort(deps: PersonasStudioActivityAdapterDeps): StudioActivityPort {
  return { latestActivity: deps.latestActivity };
}
export type PersonasRunsCleanupAdapterDeps = {
  readonly deleteRunsForPersona: ReturnType<typeof createRunsCleanup>;
};
export function makePersonasRunsCleanupPort(deps: PersonasRunsCleanupAdapterDeps): RunsCleanupPort {
  return { deleteRunsForPersona: deps.deleteRunsForPersona };
}
export type PersonasAccountsAdapterDeps = {
  readonly assertMayUploadFaces: ReturnType<typeof makeAssertMayUploadFaces>;
};
export function makePersonasAccountGuardsPort(deps: PersonasAccountsAdapterDeps): AccountGuardsPort {
  return { assertMayUploadFaces: deps.assertMayUploadFaces };
}
