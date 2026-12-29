import { describe, expect, it } from 'vitest';
import { fnv1a32, mulberry32, randomFromSeed } from './random';
describe('random', () => {
  it('draws the same sequence for the same seed and a different one for another', () => {
    const draws = (random: () => number) => [random(), random(), random()];
    expect(draws(randomFromSeed('run-1'))).toEqual(draws(randomFromSeed('run-1')));
    expect(draws(randomFromSeed('run-1'))).not.toEqual(draws(randomFromSeed('run-2')));
  });
  it('stays in [0, 1)', () => {
    const random = mulberry32(42);
    for (let draw = 0; draw < 1000; draw += 1) {
      const value = random();
      expect(value >= 0 && value < 1).toBe(true);
    }
  });
  it('hashes strings with FNV-1a', () => {
    expect(fnv1a32('')).toBe(0x811c9dc5);
    expect(fnv1a32('a')).toBe(0xe40c292c);
  });
});
