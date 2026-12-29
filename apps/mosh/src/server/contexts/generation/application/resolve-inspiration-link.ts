import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId } from '@/server/kernel/domain/brand';
import { generationErrors } from './errors';
import type { LinkImageResolver, MediaPort } from './ports';
export type ResolveInspirationLinkResult = {
  readonly assetId: AssetId;
  readonly sourceUrl: string;
};
export type ResolveInspirationLinkDeps = {
  readonly linkResolver: LinkImageResolver;
  readonly media: MediaPort;
};
export const makeResolveInspirationLink =
  (deps: ResolveInspirationLinkDeps) =>
  async (actor: Actor, url: string): Promise<ResolveInspirationLinkResult> => {
    if (actor.kind !== 'user') throw generationErrors.actorNotUser();
    const resolved = await deps.linkResolver.resolve(url);
    if (!resolved) throw generationErrors.inspirationLinkUnusable();
    const assetId = await deps.media.uploadInspirationImage(actor.userId, {
      bytes: resolved.bytes,
      contentType: resolved.contentType,
    });
    return { assetId, sourceUrl: resolved.sourceUrl };
  };
