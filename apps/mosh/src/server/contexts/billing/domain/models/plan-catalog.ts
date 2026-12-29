import type { Allowance, ModeEntitlement } from '../vocabulary';
export const PLAN_TIERS = ['studio', 'atelier', 'maison'] as const;
export type PlanTier = (typeof PLAN_TIERS)[number];
export type PlanAllowanceRule = {
  readonly allowance: Allowance;
  readonly monthlyLimit: number;
};
export type PlanCatalogEntry = {
  readonly tier: PlanTier;
  readonly name: string;
  readonly monthlyCredits: number;
  readonly entitlements: readonly ModeEntitlement[];
  readonly allowances: readonly PlanAllowanceRule[];
  readonly pricing: {
    readonly monthly: number;
    readonly yearly: number;
  };
};
export const PLAN_CATALOG: Readonly<Record<PlanTier, PlanCatalogEntry>> = {
  studio: {
    tier: 'studio',
    name: 'Studio',
    monthlyCredits: 10000,
    entitlements: ['video', 'ultrareal_modes', 'image_to_json'],
    allowances: [],
    pricing: { monthly: 29, yearly: 288 },
  },
  atelier: {
    tier: 'atelier',
    name: 'Atelier',
    monthlyCredits: 30000,
    entitlements: ['video', 'ultrareal_modes', 'image_to_json'],
    allowances: [],
    pricing: { monthly: 49, yearly: 492 },
  },
  maison: {
    tier: 'maison',
    name: 'Maison',
    monthlyCredits: 140000,
    entitlements: ['video', 'ultrareal_modes', 'image_to_json'],
    allowances: [{ allowance: 'maison_regen', monthlyLimit: 28 }],
    pricing: { monthly: 161, yearly: 1548 },
  },
};
const TIER_RANK: Readonly<Record<PlanTier, number>> = { studio: 1, atelier: 2, maison: 3 };
export function isPlanTier(value: string): value is PlanTier {
  return (PLAN_TIERS as readonly string[]).includes(value);
}
export function planTierAtLeast(tier: PlanTier, minTier: PlanTier): boolean {
  return TIER_RANK[tier] >= TIER_RANK[minTier];
}
export function entitlementsForTier(tier: PlanTier): ReadonlySet<ModeEntitlement> {
  return new Set(PLAN_CATALOG[tier].entitlements);
}
export function allowanceLimitForTier(tier: PlanTier, allowance: Allowance): number | null {
  const rule = PLAN_CATALOG[tier].allowances.find((candidate) => candidate.allowance === allowance);
  return rule ? rule.monthlyLimit : null;
}
