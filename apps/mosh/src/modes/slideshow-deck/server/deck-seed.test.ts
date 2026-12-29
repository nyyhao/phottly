import { it, expect } from 'vitest';
import { buildDeckSeed } from './deck-seed';
it('preserves the topic, caption settings and requested item count', () => {
  expect(
    buildDeckSeed('custom', {
      lane: 'broll_listicle',
      slideCount: 4,
      topic: 'City walks',
      textPosition: 'center',
      textStyle: 'pill',
    }),
  ).toMatchObject({
    roles: ['hook', 'item', 'item', 'item'],
    hookNumber: 3,
    topicHint: 'City walks',
    textPosition: 'center',
    textStyle: 'pill',
  });
});
it('uses one caption across a photo sequence', () => {
  expect(buildDeckSeed('photo_dump', { slideCount: 4 }).roles).toEqual(['repeat', 'repeat', 'repeat', 'repeat']);
});
