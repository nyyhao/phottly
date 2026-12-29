import { z } from 'zod';
import { defineMode } from '@/server/contexts/generation/domain/modes/mode-definition';
export const SLIDESHOW_NICHES = ['custom', 'photo_dump'] as const;
export type SlideshowNiche = (typeof SLIDESHOW_NICHES)[number];
export const SLIDESHOW_LANES = ['persona_selfie', 'broll_listicle', 'photo_dump', 'mixed'] as const;
export type SlideshowLane = (typeof SLIDESHOW_LANES)[number];
export const SLIDESHOW_TEXT_STYLES = ['classic_white', 'pill', 'small_lower'] as const;
export type SlideshowTextStyle = (typeof SLIDESHOW_TEXT_STYLES)[number];
export const SLIDESHOW_TEXT_POSITIONS = ['center', 'upper_third', 'lower_third'] as const;
export type SlideshowTextPosition = (typeof SLIDESHOW_TEXT_POSITIONS)[number];
export const SLIDESHOW_TOPIC_MAX_LENGTH = 300;
export const SLIDESHOW_DECK_MIN_SLIDES = 4;
export const SLIDESHOW_DECK_MAX_SLIDES = 8;
export const SLIDESHOW_DECK_DEFAULT_SLIDES = 6;
const slideshowDeckInput = z
  .object({
    niche: z.enum(SLIDESHOW_NICHES),
    topic: z
      .string()
      .transform((value) => value.replace(/\s+/g, ' ').trim())
      .pipe(z.string().max(SLIDESHOW_TOPIC_MAX_LENGTH))
      .optional(),
    lane: z.enum(SLIDESHOW_LANES).optional(),
    textStyle: z.enum(SLIDESHOW_TEXT_STYLES).optional(),
    textPosition: z.enum(SLIDESHOW_TEXT_POSITIONS).optional(),
  })
  .strict();
export type SlideshowDeckInput = z.output<typeof slideshowDeckInput>;
export const definition = defineMode<SlideshowDeckInput>({
  key: 'slideshow_deck',
  version: 1,
  lifecycle: 'admin_only',
  labels: { product: 'Slideshow deck', short: 'Slideshow' },
  outputKind: 'image',
  surfaces: { allowed: ['backoffice'], default: 'backoffice' },
  subject: 'required',
  input: {
    schema: slideshowDeckInput,
    references: [],
    adminOnlyFields: [],
  },
  outputs: {
    min: SLIDESHOW_DECK_MIN_SLIDES,
    max: SLIDESHOW_DECK_MAX_SLIDES,
    default: SLIDESHOW_DECK_DEFAULT_SLIDES,
  },
  models: {
    allowed: [
      'nano-banana-2',
      'nano-banana-2-lite',
      'nano-banana-pro',
      'gpt-image-2',
      'seedream-5-pro',
      'gpt-image-2-5-flare',
      'gpt-image-2-5-sunburst',
    ],
    default: 'nano-banana-2',
  },
  access: { entitlement: null, teaserEligible: false, accountGuards: [] },
  moderation: { textFields: ['topic'], images: 'all_references', outputs: true },
  pricing: {
    charge: 'free',
    planningFee: false,
    renderSpec: () => ({ kind: 'image', resolution: '1K' }),
  },
  planning: { kind: 'llm', shortfall: 'fail_run' },
  rendering: { anchorFirst: false, identityAngles: 'never' },
  regeneration: { allowed: true },
});
