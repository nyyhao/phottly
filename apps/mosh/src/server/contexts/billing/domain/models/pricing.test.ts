import { describe, expect, it } from 'vitest';
import {
  bindingNetUsdPerCredit,
  netUsdPerCreditForSku,
  pricingPolicy,
  stripeSkus,
  TARGET_GROSS_MARGIN,
} from './pricing';
describe('stripeSkus', () => {
  it('is every plan tier at both cycles plus every web pack — 10 SKUs today', () => {
    expect(stripeSkus()).toHaveLength(10);
  });
  it('matches the live SKU list', () => {
    expect(stripeSkus()).toEqual(
      expect.arrayContaining([
        { priceUsd: 29, credits: 10000 },
        { priceUsd: 49, credits: 30000 },
        { priceUsd: 161, credits: 140000 },
        { priceUsd: 288, credits: 120000 },
        { priceUsd: 492, credits: 360000 },
        { priceUsd: 1548, credits: 1680000 },
        { priceUsd: 4.99, credits: 1000 },
        { priceUsd: 19.99, credits: 5000 },
        { priceUsd: 39.99, credits: 10000 },
        { priceUsd: 59.99, credits: 15000 },
      ]),
    );
  });
});
describe('pricingPolicy', () => {
  it('is the worst (lowest) net USD/credit across every Stripe SKU, at today’s target margin', () => {
    const policy = pricingPolicy();
    expect(policy.targetGrossMargin).toBe(TARGET_GROSS_MARGIN);
    expect(policy.netUsdPerCredit).toBeCloseTo(0.0008945285714285715, 15);
    expect(policy.netUsdPerCredit).toBe(Math.min(...stripeSkus().map(netUsdPerCreditForSku)));
    expect(policy.netUsdPerCredit).toBe(bindingNetUsdPerCredit(stripeSkus()));
  });
});
describe('netUsdPerCreditForSku', () => {
  it('is 0 for a free (zero-credit) SKU', () => {
    expect(netUsdPerCreditForSku({ priceUsd: 10, credits: 0 })).toBe(0);
  });
  it('never goes negative even when Stripe fees would exceed the price', () => {
    expect(netUsdPerCreditForSku({ priceUsd: 0.1, credits: 100 })).toBe(0);
  });
});
