import {
  getPhotoshootGenerationStatus,
  getPhotoshootPartialSummary,
  isPendingAsset,
  resolveStudioVideoPosterUrl,
} from './studio.utils';
import type { StudioAsset, Photoshoot } from './studio.types';
import type { TimelineGroup, TimelineItem } from './studio-conversation-tab.types';
type ConversationTimelineInput = {
  personas: StudioAsset[];
  photoshoots: Photoshoot[];
  videos: StudioAsset[];
  conversationPersonaId: string | null;
};
export function buildConversationTimelineGroups({
  personas,
  photoshoots,
  videos,
  conversationPersonaId,
}: ConversationTimelineInput): TimelineGroup[] {
  if (!conversationPersonaId) {
    return [];
  }
  const personaItems: TimelineItem[] = conversationPersonaId
    ? personas
        .filter((asset) => asset.kind === 'avatar' && asset.id === conversationPersonaId)
        .map((asset) => {
          const pending = isPendingAsset(asset);
          const urls = pending ? [] : asset.url ? [asset.url] : [];
          const metadata = asset.metadata as {
            generationStatus?: string;
            anchorAssetId?: string;
          } | null;
          const anchorAssetId = metadata?.anchorAssetId;
          const assetIds = !pending && asset.url && anchorAssetId ? [anchorAssetId] : [];
          const generationStatus = metadata?.generationStatus;
          const normalizedStatus =
            generationStatus === 'pending' || generationStatus === 'processing'
              ? generationStatus
              : generationStatus === 'failed'
                ? 'failed'
                : pending
                  ? 'processing'
                  : 'success';
          return {
            id: `avatar-${asset.id}`,
            type: 'avatar',
            status: normalizedStatus,
            title: asset.name || 'avatar',
            createdAt: asset.createdAt,
            urls,
            assetIds,
            skeletonCount: 1,
            sourceGenerationId: asset.sourceGenerationId,
            recordId: asset.id,
          };
        })
    : [];
  const photoshootItemsForPersona: TimelineItem[] = photoshoots
    .filter((shoot) => {
      if (!conversationPersonaId) return false;
      if (shoot.personaAssetId === conversationPersonaId) {
        return true;
      }
      const metadata = shoot.metadata as {
        avatarAssetId?: string;
      } | null;
      return metadata?.avatarAssetId === conversationPersonaId;
    })
    .map((shoot) => {
      const mode = ((
        shoot.metadata as {
          generationMode?: string;
        } | null
      )?.generationMode ?? 'photoshoot') as 'photoshoot' | 'hook' | 'wall_text';
      const variantB =
        (
          shoot.metadata as {
            promptVariant?: string;
          } | null
        )?.promptVariant === 'b';
      const status = getPhotoshootGenerationStatus(shoot) ?? 'pending';
      const normalizedStatus =
        status === 'pending' || status === 'processing' ? status : status === 'failed' ? 'failed' : 'success';
      return {
        id: `${mode}-${shoot.id}`,
        type: mode === 'hook' ? 'hook' : mode === 'wall_text' ? 'wall_text' : 'photoshoot',
        status: normalizedStatus,
        title:
          (mode === 'hook' ? 'hook generation' : mode === 'wall_text' ? 'selfie generation' : 'feed generation') +
          (variantB ? ' · B' : ''),
        createdAt: shoot.createdAt,
        urls: shoot.frames.map((frame) => frame.url),
        assetIds: shoot.frames.map((frame) => frame.id),
        skeletonCount: shoot.frames.length > 0 ? shoot.frames.length : Math.max(1, shoot.frameCount),
        partialSummary: getPhotoshootPartialSummary(shoot),
        sourceGenerationId: shoot.sourceGenerationId,
        recordId: shoot.id,
      } satisfies TimelineItem;
    });
  const videosForPersona: TimelineItem[] = videos
    .filter((video) => {
      const metadata = video.metadata as {
        avatarAssetId?: string;
      } | null;
      if (!conversationPersonaId) return false;
      return metadata?.avatarAssetId === conversationPersonaId;
    })
    .map((video) => {
      const meta = video.metadata as {
        generationStatus?: string;
      } | null;
      const status = meta?.generationStatus;
      const normalizedStatus =
        status === 'pending' || status === 'processing' ? status : status === 'failed' ? 'failed' : 'success';
      const posterUrl = resolveStudioVideoPosterUrl(video.metadata);
      const hasVideoUrl = Boolean(video.url);
      return {
        id: `video-${video.id}`,
        type: 'video',
        status: normalizedStatus,
        title: video.name || 'video',
        createdAt: video.createdAt,
        urls: hasVideoUrl ? [video.url] : [],
        posterUrls: posterUrl ? [posterUrl] : [],
        assetIds: hasVideoUrl ? [video.id] : [],
        skeletonCount: 1,
        sourceGenerationId: video.sourceGenerationId,
        recordId: video.id,
      } satisfies TimelineItem;
    });
  const allItems = [...personaItems, ...photoshootItemsForPersona, ...videosForPersona].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  const grouped = new Map<string, TimelineGroup>();
  for (const item of allItems) {
    const generationKey = item.id.includes('pending-')
      ? item.id
      : item.id.includes('video-') || item.id.includes('avatar-')
        ? item.id
        : item.id.split('-').slice(1).join('-');
    if (!grouped.has(generationKey)) {
      grouped.set(generationKey, {
        id: generationKey,
        label: new Date(item.createdAt).toLocaleDateString(),
        sublabel: `${item.type} generation`,
        items: [],
      });
    }
    grouped.get(generationKey)!.items.push(item);
  }
  return Array.from(grouped.values());
}
