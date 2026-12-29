import type { SlideshowLane, SlideshowNiche } from '../definition';
import type { SlideRole } from '../deck-document';
import type { DeckPlanOverrides, DeckPlanSeed } from './types';
export function buildRoles(lane: SlideshowLane, count: number): SlideRole[] {
  return Array.from({ length: count }, (_, i) =>
    lane === 'photo_dump'
      ? 'repeat'
      : i === 0
        ? 'hook'
        : i === count - 1 && lane !== 'broll_listicle'
          ? 'closer'
          : 'item',
  );
}
export function buildDeckSeed(niche: SlideshowNiche, options: DeckPlanOverrides = {}): DeckPlanSeed {
  const slideCount = options.slideCount ?? 6;
  const lane = options.lane ?? (niche === 'photo_dump' ? 'photo_dump' : 'mixed');
  return {
    niche,
    lane,
    slideCount,
    roles: buildRoles(lane, slideCount),
    hookNumber: lane === 'broll_listicle' ? slideCount - 1 : null,
    topicHint: options.topic ?? '',
    textStyle: options.textStyle ?? 'classic_white',
    textPosition: options.textPosition ?? 'lower_third',
  };
}
