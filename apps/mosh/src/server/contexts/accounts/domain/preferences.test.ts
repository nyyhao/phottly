import { describe, expect, it } from 'vitest';
import { applyPreferencesPatch, DEFAULT_PREFERENCES } from './preferences';
describe('applyPreferencesPatch', () => {
  it('leaves every key unchanged for an empty patch', () => {
    expect(applyPreferencesPatch(DEFAULT_PREFERENCES, {})).toEqual(DEFAULT_PREFERENCES);
  });
  it('overrides only the keys the patch names', () => {
    const next = applyPreferencesPatch(DEFAULT_PREFERENCES, { haptics: false, defaultAspectRatio: '16:9' });
    expect(next).toEqual({ ...DEFAULT_PREFERENCES, haptics: false, defaultAspectRatio: '16:9' });
  });
  it('can set studioTourSeenAt and clear it back to null', () => {
    const seenAt = new Date('2026-09-16T12:00:00Z');
    const seen = applyPreferencesPatch(DEFAULT_PREFERENCES, { studioTourSeenAt: seenAt });
    expect(seen.studioTourSeenAt).toBe(seenAt);
    expect(applyPreferencesPatch(seen, { studioTourSeenAt: null }).studioTourSeenAt).toBeNull();
  });
});
