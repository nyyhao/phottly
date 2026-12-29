export const UGC_REACTION_EMOTIONS = [
  { id: 'shocked', label: 'Shocked' },
  { id: 'excited', label: 'Excited' },
  { id: 'laughing', label: 'Laughing' },
  { id: 'crying', label: 'Crying' },
  { id: 'disgusted', label: 'Disgusted' },
  { id: 'skeptical', label: 'Skeptical' },
  { id: 'angry', label: 'Angry' },
  { id: 'confused', label: 'Confused' },
  { id: 'cringe', label: 'Cringe' },
  { id: 'obsessed', label: 'Obsessed' },
  { id: 'disappointed', label: 'Disappointed' },
  { id: 'relieved', label: 'Relieved' },
  { id: 'smug', label: 'Smug' },
  { id: 'nervous', label: 'Nervous' },
] as const;
export type UgcReactionEmotionId = (typeof UGC_REACTION_EMOTIONS)[number]['id'];
export const UGC_REACTION_COUNT_OPTIONS = [3, 6, 9, 12] as const;
export const UGC_REACTION_CONTEXT_MAX_LENGTH = 200;
export function buildUseInUgcHref(personaId: string, frameAssetId: string): string {
  const params = new URLSearchParams({ avatar: personaId, ref: frameAssetId });
  return `/app/ugc?${params.toString()}`;
}
export function ugcReactionEmotionLabel(id: UgcReactionEmotionId): string {
  return UGC_REACTION_EMOTIONS.find((emotion) => emotion.id === id)?.label ?? id;
}
