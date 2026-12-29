import type { PlanTier } from './plan-catalog';
import type { BillingCycle } from '../vocabulary';
export type RevenueCatSubscriptionProduct = {
  readonly productId: string;
  readonly planTier: PlanTier;
  readonly billingCycle: BillingCycle;
  readonly creditsPerPeriod: number;
  readonly priceUsd: number;
};
export const REVENUECAT_SUBSCRIPTION_PRODUCTS: readonly RevenueCatSubscriptionProduct[] = [
  {
    productId: 'studio_pro_weekly',
    planTier: 'atelier',
    billingCycle: 'weekly',
    creditsPerPeriod: 5000,
    priceUsd: 7.99,
  },
  {
    productId: 'studio_pro_monthly',
    planTier: 'atelier',
    billingCycle: 'monthly',
    creditsPerPeriod: 16000,
    priceUsd: 24.99,
  },
  {
    productId: 'studio_pro_yearly',
    planTier: 'atelier',
    billingCycle: 'yearly',
    creditsPerPeriod: 16000,
    priceUsd: 199.99,
  },
];
function normalizeProductId(value: string): string {
  return value.trim().toLowerCase().split('.').pop()?.replace(/-/g, '_') ?? '';
}
function productIdMatches(candidate: string, productId: string): boolean {
  const normalizedCandidate = normalizeProductId(candidate);
  const normalizedProductId = normalizeProductId(productId);
  return (
    candidate === productId ||
    normalizedCandidate === normalizedProductId ||
    normalizedCandidate.endsWith(`_${normalizedProductId}`)
  );
}
export function findRevenueCatSubscriptionProduct(productId: string): RevenueCatSubscriptionProduct | null {
  return (
    REVENUECAT_SUBSCRIPTION_PRODUCTS.find((product) => productIdMatches(productId, product.productId)) ?? null
  );
}
