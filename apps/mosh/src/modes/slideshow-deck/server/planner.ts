import type { ModePlanner } from '@/server/contexts/generation/application/ports';
import { definition as slideshowDeck } from '../definition';
import type { PlannedSlot } from '@/server/contexts/generation/domain/run/generation-run';
import type { ModeAdapterDeps } from '@/server/contexts/generation/infrastructure/modes/mode-adapter-deps';
import type { TextModels } from '@/server/contexts/generation/infrastructure/providers/text';
import { planSlideshowDeck } from './deck-writer';
import type { DeckSlide, SlideshowDeckDocument, SlideshowSlotPlan } from '../deck-document';
export type { SlideshowSlotPlan };
export type SlideshowDeckPlannerDeps = {
  readonly textModels: TextModels;
  readonly recentPlans: ModeAdapterDeps['recentPlans'];
};
const RECENT_HOOKS_LIMIT = 30;
export function createSlideshowDeckPlanner(deps: SlideshowDeckPlannerDeps): ModePlanner {
  return {
    async plan({ run }): Promise<readonly PlannedSlot[]> {
      const input = slideshowDeck.input.schema.parse(run.input);
      const recentHooks = (await deps.recentPlans(run.ownerId, 'slideshow_deck', RECENT_HOOKS_LIMIT))
        .map((recent) => recent.plan)
        .filter(
          (plan): plan is Record<string, unknown> =>
            plan !== null &&
            (
              plan.deck as
                | {
                    niche?: unknown;
                  }
                | undefined
            )?.niche === input.niche,
        )
        .filter((plan) => plan.role === 'hook' && typeof plan.text === 'string')
        .map((plan) => plan.text as string);
      const { deck } = await planSlideshowDeck(deps.textModels, {
        niche: input.niche,
        overrides: {
          lane: input.lane,
          topic: input.topic,
          textStyle: input.textStyle,
          textPosition: input.textPosition,
          slideCount: run.slots.length,
        },
        recentHooks,
      });
      return deck.slides.map((slide, index): PlannedSlot => ({
        title: `Slide ${index + 1} (${slide.role})`,
        plan: toSlotPlan(
          deck,
          slide,
          [
            'Compose a vertical photograph with space for a caption. Leave the image free of lettering.',
            slide.shot.kind === 'persona' ? 'Keep the identity of the subject from the reference photograph.' : '',
            slide.shot.brief,
          ]
            .filter(Boolean)
            .join(' '),
        ),
      }));
    },
  };
}
function toSlotPlan(deck: SlideshowDeckDocument, slide: DeckSlide, prompt: string): SlideshowSlotPlan {
  return {
    prompt,
    role: slide.role,
    shotKind: slide.shot.kind,
    personaVisibility: slide.shot.personaVisibility,
    shotBrief: slide.shot.brief,
    text: slide.text,
    subText: slide.subText,
    deck: {
      niche: deck.niche,
      lane: deck.lane,
      topic: deck.topic,
      caption: deck.caption,
      hashtags: deck.hashtags,
      textStyle: deck.textStyle,
      textPosition: deck.textPosition,
    },
  };
}
