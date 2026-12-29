import { getPhotoshootGenerationStatus, isPendingAsset } from './studio.utils';
import type { StudioAsset, Photoshoot } from './studio.types';
type RailPersonasInput = {
  personas: StudioAsset[];
  conversationPersonaId: string | null;
  conversationSubjectLatestAt: Record<string, number>;
  generationRailIds: {
    personaIds: Set<string>;
  };
  generationRailLatestUsage: {
    personaLastUsedAt: Map<string, number>;
  };
};
export function collectConversationRailPersonas({
  personas,
  conversationPersonaId,
  conversationSubjectLatestAt,
  generationRailIds,
  generationRailLatestUsage,
}: RailPersonasInput): StudioAsset[] {
  const hasActivity = (id: string) =>
    generationRailIds.personaIds.has(id) || conversationSubjectLatestAt[id] != null;
  const list = personas.filter(
    (a) => a.kind === 'avatar' && (!isPendingAsset(a) || hasActivity(a.id) || a.id === conversationPersonaId),
  );
  const latestTs = (id: string) =>
    Math.max(generationRailLatestUsage.personaLastUsedAt.get(id) ?? 0, conversationSubjectLatestAt[id] ?? 0);
  list.sort((a, b) => {
    if (conversationPersonaId && !hasActivity(conversationPersonaId)) {
      if (a.id === conversationPersonaId) return -1;
      if (b.id === conversationPersonaId) return 1;
    }
    const aTs = latestTs(a.id);
    const bTs = latestTs(b.id);
    if (aTs !== bTs) return bTs - aTs;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
  return list;
}
type GeneratingSubjectsInput = {
  personas: StudioAsset[];
  photoshoots: Photoshoot[];
  videos: StudioAsset[];
};
export function collectGeneratingConversationSubjects({
  personas,
  photoshoots,
  videos,
}: GeneratingSubjectsInput): {
  personaIds: Set<string>;
} {
  const personaIds = new Set<string>();
  for (const shoot of photoshoots) {
    const status = getPhotoshootGenerationStatus(shoot);
    if (status !== 'pending' && status !== 'processing') continue;
    if (shoot.personaAssetId) {
      personaIds.add(shoot.personaAssetId);
    }
    const metadata = shoot.metadata as {
      avatarAssetId?: string;
    } | null;
    if (metadata?.avatarAssetId) {
      personaIds.add(metadata.avatarAssetId);
    }
  }
  for (const video of videos) {
    if (video.kind !== 'video') continue;
    const metadata = video.metadata as {
      generationStatus?: string;
      avatarAssetId?: string;
    } | null;
    if (metadata?.generationStatus !== 'pending' && metadata?.generationStatus !== 'processing') {
      continue;
    }
    if (metadata?.avatarAssetId) {
      personaIds.add(metadata.avatarAssetId);
    }
  }
  for (const asset of personas) {
    if (asset.kind !== 'avatar') continue;
    if (isPendingAsset(asset)) {
      personaIds.add(asset.id);
    }
  }
  return { personaIds };
}
