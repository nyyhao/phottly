import { describe, expect, it } from 'vitest';
import { HOLD_PROFILES, classifyHoldTier, holdWindow } from './hold-policy';
const noHistory = {
  hadPermanentSuspension: false,
  hasActiveSuspension: false,
  eventCategories: [],
  eventSeverities: [],
} as const;
describe('classifyHoldTier', () => {
  it('is null when there is no enforcement history at all', () => {
    expect(classifyHoldTier(noHistory)).toBeNull();
  });
  it('is zero_tolerance when a zero-tolerance category was ever recorded', () => {
    expect(classifyHoldTier({ ...noHistory, eventCategories: ['restricted-subject'] })).toBe('zero_tolerance');
    expect(classifyHoldTier({ ...noHistory, eventCategories: ['restricted-subject'] })).toBe('zero_tolerance');
  });
  it('zero_tolerance wins even alongside an active suspension', () => {
    expect(
      classifyHoldTier({ ...noHistory, hasActiveSuspension: true, eventCategories: ['restricted-subject'] }),
    ).toBe('zero_tolerance');
  });
  it('is serious for a high or critical severity event', () => {
    expect(classifyHoldTier({ ...noHistory, eventSeverities: ['high'] })).toBe('serious');
    expect(classifyHoldTier({ ...noHistory, eventSeverities: ['critical'] })).toBe('serious');
  });
  it('is serious for a permanent suspension even without a high-severity event', () => {
    expect(classifyHoldTier({ ...noHistory, hadPermanentSuspension: true })).toBe('serious');
  });
  it('is not serious for a low or medium severity event', () => {
    expect(classifyHoldTier({ ...noHistory, eventSeverities: ['low', 'medium'] })).toBeNull();
  });
  it('is standard for an active suspension with no serious or zero-tolerance history', () => {
    expect(classifyHoldTier({ ...noHistory, hasActiveSuspension: true })).toBe('standard');
  });
});
describe('holdWindow', () => {
  it('adds the profile days to the captured time', () => {
    const capturedAt = new Date('2026-01-01T00:00:00Z');
    const window = holdWindow(capturedAt, HOLD_PROFILES.standard);
    expect(window.holdExpiresAt.toISOString()).toBe('2027-01-01T00:00:00.000Z');
    expect(window.reviewDueAt.toISOString()).toBe('2026-04-01T00:00:00.000Z');
  });
  it('every profile keeps review before (or at) expiry', () => {
    for (const profile of Object.values(HOLD_PROFILES)) {
      expect(profile.reviewDays).toBeLessThanOrEqual(profile.holdDays);
    }
  });
});
