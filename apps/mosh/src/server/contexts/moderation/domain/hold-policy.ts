import {
  ZERO_TOLERANCE_CATEGORIES,
  type ClassifierCategory,
  type HoldBasis,
  type ModerationSeverity,
} from './vocabulary';
export type HoldTier = 'zero_tolerance' | 'serious' | 'standard';
export type HoldProfile = {
  readonly basis: HoldBasis;
  readonly holdDays: number;
  readonly reviewDays: number;
  readonly permanentBlock: boolean;
};
export const HOLD_PROFILES: Record<HoldTier, HoldProfile> = {
  zero_tolerance: { basis: 'legal_obligation', holdDays: 1825, reviewDays: 180, permanentBlock: true },
  serious: { basis: 'legal_claims', holdDays: 365, reviewDays: 90, permanentBlock: false },
  standard: { basis: 'ban_evasion', holdDays: 365, reviewDays: 90, permanentBlock: false },
};
const SERIOUS_SEVERITIES: ReadonlySet<ModerationSeverity> = new Set(['high', 'critical']);
export type HoldClassificationInput = {
  readonly hadPermanentSuspension: boolean;
  readonly hasActiveSuspension: boolean;
  readonly eventCategories: readonly ClassifierCategory[];
  readonly eventSeverities: readonly ModerationSeverity[];
};
export function classifyHoldTier(input: HoldClassificationInput): HoldTier | null {
  const zeroTolerance = input.eventCategories.some((category) =>
    (ZERO_TOLERANCE_CATEGORIES as readonly ClassifierCategory[]).includes(category),
  );
  if (zeroTolerance) return 'zero_tolerance';
  const serious =
    input.hadPermanentSuspension || input.eventSeverities.some((severity) => SERIOUS_SEVERITIES.has(severity));
  if (serious) return 'serious';
  if (input.hasActiveSuspension) return 'standard';
  return null;
}
export type HoldWindow = {
  readonly holdExpiresAt: Date;
  readonly reviewDueAt: Date;
};
const DAY_MS = 24 * 60 * 60 * 1000;
export function holdWindow(capturedAt: Date, profile: HoldProfile): HoldWindow {
  return {
    holdExpiresAt: new Date(capturedAt.getTime() + profile.holdDays * DAY_MS),
    reviewDueAt: new Date(capturedAt.getTime() + profile.reviewDays * DAY_MS),
  };
}
export function severityForTier(tier: HoldTier): ModerationSeverity {
  if (tier === 'zero_tolerance') return 'critical';
  if (tier === 'serious') return 'high';
  return 'medium';
}
