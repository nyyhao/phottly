import { describe, expect, it } from 'vitest';
import {
  allowanceLimitForTier,
  entitlementsForTier,
  PLAN_CATALOG,
  PLAN_TIERS,
  planTierAtLeast,
} from './plan-catalog';
describe('PLAN_CATALOG', () => {
  it('every tier is listed in PLAN_TIERS exactly once', () => {
    expect(Object.keys(PLAN_CATALOG).sort()).toEqual([...PLAN_TIERS].sort());
  });
  it('yearly pricing is the whole year charged at once (discounted ~20%), not a per-month display figure', () => {
    for (const entry of Object.values(PLAN_CATALOG)) {
      const undiscountedYear = entry.pricing.monthly * 12;
      expect(entry.pricing.yearly).toBeLessThan(undiscountedYear);
      expect(entry.pricing.yearly).toBeGreaterThan(undiscountedYear * 0.7);
    }
  });
});
describe('planTierAtLeast', () => {
  it('studio is not atelier or higher; atelier and maison are', () => {
    expect(planTierAtLeast('studio', 'atelier')).toBe(false);
    expect(planTierAtLeast('atelier', 'atelier')).toBe(true);
    expect(planTierAtLeast('maison', 'atelier')).toBe(true);
  });
});
describe('entitlementsForTier', () => {
  it('every tier gets every mode entitlement', () => {
    expect(entitlementsForTier('studio')).toEqual(new Set(['video', 'ultrareal_modes', 'image_to_json']));
    expect(entitlementsForTier('atelier')).toEqual(new Set(['video', 'ultrareal_modes', 'image_to_json']));
    expect(entitlementsForTier('maison')).toEqual(new Set(['video', 'ultrareal_modes', 'image_to_json']));
  });
});
describe('allowanceLimitForTier', () => {
  it('only maison grants the maison_regen allowance', () => {
    expect(allowanceLimitForTier('maison', 'maison_regen')).toBe(28);
    expect(allowanceLimitForTier('studio', 'maison_regen')).toBeNull();
    expect(allowanceLimitForTier('atelier', 'maison_regen')).toBeNull();
  });
});
