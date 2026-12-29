export const STUDIO_ASSET_KINDS = [
  'avatar',
  'product',
  'photoshoot_frame',
  'video',
  'persona_ref',
  'persona_angle',
  'creation',
] as const;
export type StudioAssetKind = (typeof STUDIO_ASSET_KINDS)[number];
export function normalizeStudioAssetKind(value: unknown): StudioAssetKind | null {
  if (typeof value !== 'string') {
    return null;
  }
  const normalized = value.trim().toLowerCase();
  return STUDIO_ASSET_KINDS.includes(normalized as StudioAssetKind) ? (normalized as StudioAssetKind) : null;
}
