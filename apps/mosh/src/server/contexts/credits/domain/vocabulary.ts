export const LEDGER_REASONS = [
  'purchase',
  'subscription_grant',
  'streak_reward',
  'feedback_reward',
  'generation_charge',
  'generation_refund',
  'report_refund',
  'billing_clawback',
  'admin_adjustment',
  'migration_balance_reset',
] as const;
export type LedgerReason = (typeof LEDGER_REASONS)[number];
export const LEDGER_REFERENCE_TYPES = [
  'run',
  'purchase',
  'subscription_period',
  'streak_claim',
  'feedback_gift',
  'refund',
  'report',
] as const;
export type LedgerReferenceType = (typeof LEDGER_REFERENCE_TYPES)[number];
export const CHARGE_REASONS = ['generation_charge'] as const satisfies readonly LedgerReason[];
export type ChargeReason = (typeof CHARGE_REASONS)[number];
export const GRANT_REASONS = [
  'purchase',
  'subscription_grant',
  'streak_reward',
  'feedback_reward',
] as const satisfies readonly LedgerReason[];
export type GrantReason = (typeof GRANT_REASONS)[number];
export const REFUND_REASONS = ['generation_refund', 'report_refund'] as const satisfies readonly LedgerReason[];
export type RefundReason = (typeof REFUND_REASONS)[number];
export const CLAWBACK_REASONS = ['billing_clawback'] as const satisfies readonly LedgerReason[];
export type ClawbackReason = (typeof CLAWBACK_REASONS)[number];
export const ADJUSTMENT_REASONS = ['admin_adjustment'] as const satisfies readonly LedgerReason[];
export type AdjustmentReason = (typeof ADJUSTMENT_REASONS)[number];
export const MIGRATION_REASONS = ['migration_balance_reset'] as const satisfies readonly LedgerReason[];
export type MigrationReason = (typeof MIGRATION_REASONS)[number];
export type MovementSign = 'negative' | 'positive' | 'either';
export function expectedSign(reason: LedgerReason): MovementSign {
  if (isOneOf(reason, CHARGE_REASONS) || isOneOf(reason, CLAWBACK_REASONS)) return 'negative';
  if (isOneOf(reason, GRANT_REASONS) || isOneOf(reason, REFUND_REASONS)) return 'positive';
  return 'either';
}
function isOneOf<Reason extends LedgerReason>(reason: LedgerReason, set: readonly Reason[]): reason is Reason {
  return (set as readonly LedgerReason[]).includes(reason);
}
