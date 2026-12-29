import { buildSubscriptionPlanFeatures } from '@/lib/pricing/platform-economics';
import {
  allowanceLimitForTier,
  PLAN_CATALOG,
  planTierAtLeast as billingPlanTierAtLeast,
} from '@/server/contexts/billing/domain/models/plan-catalog';
export type SubscriptionPlanId =
  'studio-monthly' | 'studio-yearly' | 'atelier-monthly' | 'atelier-yearly' | 'maison-monthly' | 'maison-yearly';
export type BillingCycle = 'monthly' | 'yearly';
export type PlanTier = 'studio' | 'atelier' | 'maison';
export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string;
  tier: PlanTier;
  billingCycle: BillingCycle;
  price: number;
  amountCents: number;
  stripeInterval: 'month' | 'year';
  creditsPerPeriod: number;
  creditsPerMonth: number;
  features: string[];
  popular: boolean;
  savings?: string;
  canUploadCustomAvatar: boolean;
}
function catalogPlan(
  id: SubscriptionPlanId,
  tier: PlanTier,
  cycle: BillingCycle,
  extras: Pick<SubscriptionPlan, 'popular' | 'canUploadCustomAvatar'> & {
    savings?: string;
  },
): SubscriptionPlan {
  const entry = PLAN_CATALOG[tier];
  const yearly = cycle === 'yearly';
  const creditsPerMonth = entry.monthlyCredits;
  const chargedUsd = yearly ? entry.pricing.yearly : entry.pricing.monthly;
  return {
    id,
    name: entry.name,
    tier,
    billingCycle: cycle,
    price: yearly ? entry.pricing.yearly / 12 : entry.pricing.monthly,
    amountCents: chargedUsd * 100,
    stripeInterval: yearly ? 'year' : 'month',
    creditsPerPeriod: yearly ? creditsPerMonth * 12 : creditsPerMonth,
    creditsPerMonth,
    features: buildSubscriptionPlanFeatures(tier, creditsPerMonth),
    ...extras,
  };
}
export const SUBSCRIPTION_PLANS: Record<SubscriptionPlanId, SubscriptionPlan> = {
  'studio-monthly': catalogPlan('studio-monthly', 'studio', 'monthly', {
    popular: false,
    canUploadCustomAvatar: true,
  }),
  'studio-yearly': catalogPlan('studio-yearly', 'studio', 'yearly', {
    popular: false,
    savings: '20%',
    canUploadCustomAvatar: true,
  }),
  'atelier-monthly': catalogPlan('atelier-monthly', 'atelier', 'monthly', {
    popular: true,
    canUploadCustomAvatar: true,
  }),
  'atelier-yearly': catalogPlan('atelier-yearly', 'atelier', 'yearly', {
    popular: true,
    savings: '20%',
    canUploadCustomAvatar: true,
  }),
  'maison-monthly': catalogPlan('maison-monthly', 'maison', 'monthly', {
    popular: false,
    canUploadCustomAvatar: true,
  }),
  'maison-yearly': catalogPlan('maison-yearly', 'maison', 'yearly', {
    popular: false,
    savings: '20%',
    canUploadCustomAvatar: true,
  }),
};
export function getPlansByBillingCycle(cycle: BillingCycle): SubscriptionPlan[] {
  return Object.values(SUBSCRIPTION_PLANS).filter((plan) => plan.billingCycle === cycle);
}
export function isSubscriptionPlanId(value: unknown): value is SubscriptionPlanId {
  return typeof value === 'string' && SUBSCRIPTION_PLAN_IDS.includes(value as SubscriptionPlanId);
}
const SUBSCRIPTION_PLAN_IDS: SubscriptionPlanId[] = [
  'studio-monthly',
  'studio-yearly',
  'atelier-monthly',
  'atelier-yearly',
  'maison-monthly',
  'maison-yearly',
];
export function planAllowsCustomPersonaUpload(planId: string | null | undefined): boolean {
  return isSubscriptionPlanId(planId) && SUBSCRIPTION_PLANS[planId].canUploadCustomAvatar;
}
export function planAllowsVideoMode(planId: string | null | undefined): boolean {
  return isSubscriptionPlanId(planId);
}
export function planAllowsImageToJson(planId: string | null | undefined): boolean {
  return isSubscriptionPlanId(planId);
}
function tierOfPlan(planId: string | null | undefined): PlanTier | null {
  if (!isSubscriptionPlanId(planId)) return null;
  return SUBSCRIPTION_PLANS[planId].tier;
}
export function planTierAtLeast(planId: string | null | undefined, minTier: PlanTier): boolean {
  const tier = tierOfPlan(planId);
  return tier ? billingPlanTierAtLeast(tier, minTier) : false;
}
export function planAllowsUltraReal(planId: string | null | undefined): boolean {
  return isSubscriptionPlanId(planId);
}
export const MAISON_MONTHLY_REGEN_LIMIT = allowanceLimitForTier('maison', 'maison_regen') ?? 0;
