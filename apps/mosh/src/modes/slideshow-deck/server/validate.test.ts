import { buildRoles } from './deck-seed';
import { describe, expect, it } from 'vitest';
import type { DeckPlanSeed } from './types';
import { jaccard, validateDeck } from './validate';
const seed: DeckPlanSeed = {
  niche: 'custom',
  lane: 'broll_listicle',
  slideCount: 5,
  roles: buildRoles('broll_listicle', 5),
  hookNumber: 4,
  topicHint: 'boundaries that changed how people treat her',
  textStyle: 'classic_white',
  textPosition: 'center',
};
function goodDeck() {
  return {
    topic: 'boundaries that quietly changed how people treat her',
    slides: [
      {
        role: 'hook',
        text: '4 boundaries i set this year that changed how everyone treats me:',
        subText: null,
        shot: {
          kind: 'broll',
          brief: 'evening hotel corridor with warm sconce light, she walks away from camera far down the hall',
          personaVisibility: 'distant',
        },
      },
      ...[1, 2, 3, 4].map((n) => ({
        role: 'item',
        text: `boundary number ${n} stated plainly in her own words`,
        subText: null,
        shot: {
          kind: 'broll',
          brief: 'city window at night with rain, a glass of water on the sill catching streetlight',
          personaVisibility: 'none',
        },
      })),
    ],
    caption: 'the peace was on the other side of awkward conversations',
    hashtags: ['#softlife', '#boundaries', '#selfconcept'],
  };
}
describe('validateDeck', () => {
  it('passes and normalizes a valid deck', () => {
    const result = validateDeck(goodDeck(), seed);
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    expect(result.deck.slides).toHaveLength(5);
    expect(result.deck.textStyle).toBe('classic_white');
    expect(result.deck.niche).toBe('custom');
  });
  it('rejects a slide-count mismatch', () => {
    const deck = goodDeck();
    deck.slides.pop();
    expect(validateDeck(deck, seed).ok).toBe(false);
  });
  it('enforces the 120-char hard cap but allows up to it', () => {
    const okDeck = goodDeck();
    okDeck.slides[1]!.text = 'x'.repeat(95);
    expect(validateDeck(okDeck, seed).ok).toBe(true);
    const deck = goodDeck();
    deck.slides[1]!.text = 'x'.repeat(125);
    const result = validateDeck(deck, seed);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/max 120/);
  });
  it('rejects a hook missing the number it promises', () => {
    const deck = goodDeck();
    deck.slides[0]!.text = 'boundaries i set this year that changed everything:';
    const result = validateDeck(deck, seed);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/number 4/);
  });
  it('rejects a hook that near-duplicates a recent deck', () => {
    const result = validateDeck(goodDeck(), seed, [
      '4 boundaries i set this year that changed how everyone treats me:',
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/near-duplicates/);
  });
  it('enforces the photo_dump verbatim repeat', () => {
    const dumpSeed: DeckPlanSeed = {
      ...seed,
      niche: 'photo_dump',
      lane: 'photo_dump',
      slideCount: 4,
      roles: buildRoles('photo_dump', 4),
      hookNumber: null,
    };
    const line = '“it was always you”';
    const dump = {
      topic: 'a feeling about a person that never got said out loud',
      slides: [0, 1, 2, 3].map(() => ({
        role: 'repeat',
        text: line,
        subText: null,
        shot: {
          kind: 'broll',
          brief: 'wide meadow under overcast sky, two figures far away walking toward a treeline',
          personaVisibility: 'none',
        },
      })),
      caption: 'no caption needed',
      hashtags: ['#photodump', '#aesthetic', '#fyp'],
    };
    expect(validateDeck(dump, dumpSeed).ok).toBe(true);
    const broken = structuredClone(dump);
    broken.slides[2]!.text = 'a different line';
    expect(validateDeck(broken, dumpSeed).ok).toBe(false);
  });
  it('coerces enum drift instead of rejecting it', () => {
    const deck = goodDeck();
    (
      deck.slides[1]!.shot as {
        personaVisibility: string;
      }
    ).personaVisibility = 'visible';
    (
      deck.slides[2]!.shot as {
        kind: string;
      }
    ).kind = 'selfie';
    const result = validateDeck(deck, seed);
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    expect(result.deck.slides[1]!.shot.personaVisibility).toBe('none');
    expect(result.deck.slides[2]!.shot.kind).toBe('persona');
    expect(result.deck.slides[2]!.shot.personaVisibility).toBe('face');
    expect(result.deck.slides[0]!.role).toBe('hook');
  });
  it('truncates hashtag overflow but still rejects underflow', () => {
    const deck = goodDeck();
    (
      deck as {
        hashtags: string[];
      }
    ).hashtags = ['#a1', '#b2', '#c3', '#d4', '#e5', '#f6', '#g7'];
    const result = validateDeck(deck, seed);
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (result.ok) expect(result.deck.hashtags).toHaveLength(5);
    const thin = goodDeck();
    (
      thin as {
        hashtags: string[];
      }
    ).hashtags = ['#only', '#two'];
    expect(validateDeck(thin, seed).ok).toBe(false);
  });
});
describe('jaccard', () => {
  it('scores identical text near 1 and unrelated text low', () => {
    expect(jaccard('5 shifts that ended my chasing era', '5 shifts that ended my chasing era')).toBeGreaterThan(
      0.99,
    );
    expect(jaccard('completely different words here', '5 shifts that ended my chasing era')).toBeLessThan(0.2);
  });
});
