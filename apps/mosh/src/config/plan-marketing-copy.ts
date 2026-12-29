import type { SubscriptionPlan } from '@/config/subscription-plans';
import { SUBSCRIPTION_PLANS } from '@/config/subscription-plans';
export const PRICING_SECTION_COPY = {
  eyebrow: 'Pricing',
  titleLead: 'Simple, transparent',
  titleAccent: 'pricing',
  subline: 'No hidden fees. Cancel whenever.',
  usageFootnote: 'Generation costs depend on the selected model, output size and duration.',
  legalFootnote: 'Prices in USD · Subscriptions auto-renew until canceled · Cancel anytime',
} as const;
export function formatPlanTokenSubtitle(creditsPerMonth: number): string {
  return `${creditsPerMonth.toLocaleString()} tokens / month`;
}
const PLAN_FEATURE_TOOLTIPS: Record<string, string> = {
  'UltraReal mode': 'Our most realistic image mode - UltraReal Selfies, phone-camera real.',
  'Remix mode':
    'Turn any single generation into a complete set of matching photos with close-ups, side angles, and varied expressions.',
  'Daily bonus credits':
    'Claim bonus credits every day you sign in. Streak rewards grow from 25 up to 150 credits per day.',
};
export function getPlanFeatureTooltip(feature: string): string | undefined {
  return PLAN_FEATURE_TOOLTIPS[feature];
}
type PlanDisplayPricing = {
  price: number;
  compareAtPrice: number;
  discountPercent: number;
  savingsVsMonthly: number | null;
};
export function getPlanDisplayPricing(plan: SubscriptionPlan): PlanDisplayPricing {
  const monthlyPlan = Object.values(SUBSCRIPTION_PLANS).find(
    (candidate) => candidate.tier === plan.tier && candidate.billingCycle === 'monthly',
  );
  const compareAtPrice = monthlyPlan?.price ?? plan.price;
  const discountPercent =
    plan.billingCycle === 'yearly' && compareAtPrice > plan.price
      ? Math.round(((compareAtPrice - plan.price) / compareAtPrice) * 100)
      : 0;
  return {
    price: plan.price,
    compareAtPrice,
    discountPercent,
    savingsVsMonthly: plan.billingCycle === 'yearly' && monthlyPlan ? (monthlyPlan.price - plan.price) * 12 : null,
  };
}
