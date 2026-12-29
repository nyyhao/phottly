import { describe, expect, it } from 'vitest';
import { prorateCreditsForRefund } from './refund-proration';
describe('prorateCreditsForRefund', () => {
  it('a full refund claws back every credit', () => {
    expect(prorateCreditsForRefund(10000, 2900, 2900)).toBe(10000);
  });
  it('a half refund claws back half the credits, rounded up', () => {
    expect(prorateCreditsForRefund(10000, 1450, 2900)).toBe(5000);
    expect(prorateCreditsForRefund(9999, 1450, 2900)).toBe(5000);
  });
  it('any non-zero refund claws back at least 1 credit', () => {
    expect(prorateCreditsForRefund(10000, 1, 1000000)).toBe(1);
  });
  it.each([
    [0, 100, 100],
    [100, 0, 100],
    [100, 100, 0],
  ])('is 0 when any input is non-positive (%s, %s, %s)', (totalCredits, refundedMinor, chargedMinor) => {
    expect(prorateCreditsForRefund(totalCredits, refundedMinor, chargedMinor)).toBe(0);
  });
});
