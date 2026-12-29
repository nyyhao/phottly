import { describe, expect, it } from 'vitest';
import { isEligibleForWinback, isWithinWinbackWindow, winbackDiscountedPriceUsd } from './winback';
const createdAt = new Date('2026-09-16T00:00:00Z');
describe('isWithinWinbackWindow', () => {
  it('true just after creation, false at exactly 24h and beyond', () => {
    expect(isWithinWinbackWindow(createdAt, new Date('2026-09-16T00:00:01Z'))).toBe(true);
    expect(isWithinWinbackWindow(createdAt, new Date('2026-09-17T00:00:00Z'))).toBe(false);
    expect(isWithinWinbackWindow(createdAt, new Date('2026-09-17T00:00:01Z'))).toBe(false);
  });
  it('false for a "creation" in the future (clock skew fails closed)', () => {
    expect(isWithinWinbackWindow(new Date('2026-09-20T00:00:00Z'), createdAt)).toBe(false);
  });
});
describe('isEligibleForWinback', () => {
  const base = { billingCycle: 'monthly' as const, accountCreatedAt: createdAt, hasPriorLiveSubscription: false };
  const soonAfterCreation = new Date('2026-09-16T01:00:00Z');
  it('eligible: monthly, within window, never held a live subscription', () => {
    expect(isEligibleForWinback(base, soonAfterCreation)).toBe(true);
  });
  it('refuses a yearly plan', () => {
    expect(isEligibleForWinback({ ...base, billingCycle: 'yearly' }, soonAfterCreation)).toBe(false);
  });
  it('refuses outside the 24h window', () => {
    expect(isEligibleForWinback(base, new Date('2026-09-18T00:00:00Z'))).toBe(false);
  });
  it('refuses an account that has ever held a live-status subscription', () => {
    expect(isEligibleForWinback({ ...base, hasPriorLiveSubscription: true }, soonAfterCreation)).toBe(false);
  });
});
describe('winbackDiscountedPriceUsd', () => {
  it('25% off, rounded to cents', () => {
    expect(winbackDiscountedPriceUsd(29)).toBe(21.75);
    expect(winbackDiscountedPriceUsd(49)).toBe(36.75);
  });
});
