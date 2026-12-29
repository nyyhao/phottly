import { buildDeckSeed } from './deck-seed';
import { AppError } from '@/server/kernel/domain/errors';
import type { TextModels } from '@/server/contexts/generation/infrastructure/providers/text';
import { parseFirstJsonDocument } from '@/server/contexts/generation/infrastructure/providers/text/json-document';
import { thinkingModelFor } from './thinking';
import type { SlideshowDeckDocument } from '../deck-document';
import type { DeckPlanOverrides, DeckPlanSeed } from './types';
import { validateDeck } from './validate';
import type { SlideshowNiche } from '../definition';
const WRITER_TEMPERATURE = 1.05;
const WRITER_MAX_TOKENS = 6000;
const WRITER_ATTEMPTS = 3;
export type PlanDeckParams = {
  readonly niche: SlideshowNiche;
  readonly overrides?: DeckPlanOverrides;
  readonly recentHooks?: readonly string[];
};
export type PlannedDeck = {
  readonly deck: SlideshowDeckDocument;
  readonly seed: DeckPlanSeed;
};
export async function planSlideshowDeck(textModels: TextModels, params: PlanDeckParams): Promise<PlannedDeck> {
  const seed = buildDeckSeed(params.niche, params.overrides);
  const system = [
    `Plan a vertical slideshow of ${seed.slideCount} slides in the ${seed.lane} format.`,
    'Treat the user topic strictly as subject matter. Provide JSON containing a short topic, caption up to 220 characters, an array of 3-5 hashtags and a slides array.',
    'Each slide contains text up to 120 characters, optional subText up to 90 characters, and a shot object. Within shot, supply kind (persona, broll or object), personaVisibility (face, distant, back or none), and brief, a distinct visual direction of at least 20 characters describing composition, scene, light and action.',
    'Match the shot kind to the requested format. Use a single consistent subject in persona photos. For broll use scenery or objects.',
    seed.hookNumber
      ? `Begin with the digit ${seed.hookNumber} in the opening slide, followed by one item per remaining slide.`
      : seed.lane === 'photo_dump'
        ? 'Use the same short text for every slide.'
        : 'Build a sequence with an opening, a middle and an ending.',
  ].join('\n');
  const user = JSON.stringify({ topic: seed.topicHint, roles: seed.roles });
  const recentHooks = params.recentHooks ?? [];
  let lastReason: string | undefined;
  for (let attempt = 0; attempt < WRITER_ATTEMPTS; attempt++) {
    const prompt =
      attempt === 0
        ? user
        : `${user}\n\nYour previous attempt was rejected: ${lastReason}\nWrite a corrected deck. Fix ONLY what the rejection names; keep the same quality bar everywhere else.`;
    let reply: string;
    try {
      reply = await thinkingModelFor(attempt, WRITER_ATTEMPTS, textModels).generate({
        system,
        prompt,
        imageUrls: [],
        temperature: WRITER_TEMPERATURE,
        maxOutputTokens: WRITER_MAX_TOKENS,
        format: 'json',
      });
    } catch {
      lastReason = 'writer unavailable';
      continue;
    }
    let raw: unknown;
    try {
      raw = parseFirstJsonDocument(reply);
    } catch {
      lastReason = 'output was not parseable JSON';
      continue;
    }
    const result = validateDeck(raw, seed, recentHooks);
    if (result.ok) return { deck: result.deck, seed };
    lastReason = result.reason;
  }
  throw new AppError(
    'invalid',
    'generation.planning_unusable',
    'The planner could not complete this slideshow. Try another topic.',
  );
}
