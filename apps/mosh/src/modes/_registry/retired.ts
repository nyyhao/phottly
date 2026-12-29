export const RETIRED_MODE_KEYS = [
    'ultrareal_selfies_legacy',
    'legacy_hook',
    'legacy_ultrareal_candids',
    'legacy_ultrareal_posed',
    'legacy_social_magic',
    'legacy_image_generation',
    'viral',
    'ultrareal_fits',
    'ultrareal_slideshow',
] as const;
export type RetiredModeKey = (typeof RETIRED_MODE_KEYS)[number];
