import type { SlideshowLane, SlideshowNiche, SlideshowTextPosition, SlideshowTextStyle } from './definition';
export type SlideRole = 'hook' | 'item' | 'repeat' | 'closer';
export type SlideShotKind = 'persona' | 'broll' | 'object';
export type PersonaVisibility = 'face' | 'distant' | 'back' | 'none';
export interface SlideShot {
  readonly kind: SlideShotKind;
  readonly brief: string;
  readonly personaVisibility: PersonaVisibility;
}
export interface DeckSlide {
  readonly role: SlideRole;
  readonly text: string;
  readonly subText: string | null;
  readonly shot: SlideShot;
}
export interface SlideshowDeckDocument {
  readonly niche: SlideshowNiche;
  readonly lane: SlideshowLane;
  readonly topic: string;
  readonly slides: readonly DeckSlide[];
  readonly caption: string;
  readonly hashtags: readonly string[];
  readonly textStyle: SlideshowTextStyle;
  readonly textPosition: SlideshowTextPosition;
}
export type SlideshowSlotPlan = {
  readonly prompt: string;
  readonly role: DeckSlide['role'];
  readonly shotKind: DeckSlide['shot']['kind'];
  readonly personaVisibility: DeckSlide['shot']['personaVisibility'];
  readonly shotBrief: string;
  readonly text: string;
  readonly subText: string | null;
  readonly deck: {
    readonly niche: SlideshowDeckDocument['niche'];
    readonly lane: SlideshowDeckDocument['lane'];
    readonly topic: string;
    readonly caption: string;
    readonly hashtags: readonly string[];
    readonly textStyle: SlideshowDeckDocument['textStyle'];
    readonly textPosition: SlideshowDeckDocument['textPosition'];
  };
};
function isSlideshowSlotPlan(plan: unknown): plan is SlideshowSlotPlan {
  return (
    typeof plan === 'object' &&
    plan !== null &&
    typeof (plan as Partial<SlideshowSlotPlan>).prompt === 'string' &&
    (plan as Partial<SlideshowSlotPlan>).deck !== undefined
  );
}
export function assembleDeck(
  slotPlans: ReadonlyArray<Record<string, unknown> | null>,
): SlideshowDeckDocument | null {
  const plans = slotPlans.filter(isSlideshowSlotPlan);
  const shared = plans[0];
  if (!shared) return null;
  return {
    niche: shared.deck.niche,
    lane: shared.deck.lane,
    topic: shared.deck.topic,
    caption: shared.deck.caption,
    hashtags: shared.deck.hashtags,
    textStyle: shared.deck.textStyle,
    textPosition: shared.deck.textPosition,
    slides: plans.map((plan) => ({
      role: plan.role,
      text: plan.text,
      subText: plan.subText,
      shot: { kind: plan.shotKind, brief: plan.shotBrief, personaVisibility: plan.personaVisibility },
    })),
  };
}
