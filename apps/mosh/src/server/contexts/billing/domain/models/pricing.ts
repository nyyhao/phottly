import { PLAN_CATALOG } from './plan-catalog';
import { WEB_CREDIT_PACKS } from './credit-packs';
export type PricingPolicy = {
  readonly netUsdPerCredit: number;
  readonly targetGrossMargin: number;
};
export const TARGET_GROSS_MARGIN = 0.4;
export const STRIPE_PERCENT_FEE = 0.029;
export const STRIPE_FIXED_FEE_USD = 0.3;
export type BillingCreditSku = {
  readonly priceUsd: number;
  readonly credits: number;
};
export function netUsdPerCreditForSku(sku: BillingCreditSku): number {
  if (sku.credits <= 0) return 0;
  const netRevenueUsd = sku.priceUsd * (1 - STRIPE_PERCENT_FEE) - STRIPE_FIXED_FEE_USD;
  return Math.max(0, netRevenueUsd) / sku.credits;
}
export function bindingNetUsdPerCredit(skus: readonly BillingCreditSku[]): number {
  const netsPerCredit = skus.map(netUsdPerCreditForSku);
  return netsPerCredit.length > 0 ? Math.min(...netsPerCredit) : 0;
}
export function stripeSkus(): readonly BillingCreditSku[] {
  const planSkus = Object.values(PLAN_CATALOG).flatMap((entry) => [
    { priceUsd: entry.pricing.monthly, credits: entry.monthlyCredits },
    { priceUsd: entry.pricing.yearly, credits: entry.monthlyCredits * 12 },
  ]);
  const packSkus = WEB_CREDIT_PACKS.map((pack) => ({ priceUsd: pack.priceUsd, credits: pack.credits }));
  return [...planSkus, ...packSkus];
}
export function pricingPolicy(): PricingPolicy {
  return { netUsdPerCredit: bindingNetUsdPerCredit(stripeSkus()), targetGrossMargin: TARGET_GROSS_MARGIN };
}
