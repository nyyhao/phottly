import type { SlideshowLane, SlideshowNiche, SlideshowTextPosition, SlideshowTextStyle } from '../definition';
import type { SlideRole } from '../deck-document';
export interface DeckPlanSeed {
  readonly niche: SlideshowNiche;
  readonly lane: SlideshowLane;
  readonly slideCount: number;
  readonly roles: readonly SlideRole[];
  readonly hookNumber: number | null;
  readonly topicHint: string;
  readonly textStyle: SlideshowTextStyle;
  readonly textPosition: SlideshowTextPosition;
}
export interface DeckPlanOverrides {
  readonly lane?: SlideshowLane;
  readonly slideCount?: number;
  readonly textStyle?: SlideshowTextStyle;
  readonly textPosition?: SlideshowTextPosition;
  readonly topic?: string;
}
