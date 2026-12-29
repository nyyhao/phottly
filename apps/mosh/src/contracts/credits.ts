import { z } from 'zod';
import { isoDateTime, pageOf, pageQuery } from './common';
const LEDGER_REASONS = [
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
export const ledgerReasonSchema = z.enum(LEDGER_REASONS);
const LEDGER_REFERENCE_TYPES = [
  'run',
  'purchase',
  'subscription_period',
  'streak_claim',
  'feedback_gift',
  'refund',
  'report',
] as const;
export const ledgerReferenceTypeSchema = z.enum(LEDGER_REFERENCE_TYPES);
export const balanceQuery = z.object({ userId: z.uuid().optional() });
export type BalanceQuery = z.infer<typeof balanceQuery>;
export const balanceResponse = z.object({ balance: z.number() });
export type BalanceResponse = z.infer<typeof balanceResponse>;
export const ledgerQuery = pageQuery.extend({ userId: z.uuid().optional() });
export type LedgerQuery = z.infer<typeof ledgerQuery>;
export const ledgerEntryResponse = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  delta: z.number(),
  balanceAfter: z.number(),
  reason: ledgerReasonSchema,
  reference: z.object({ type: ledgerReferenceTypeSchema, id: z.string() }).nullable(),
  idempotencyKey: z.string(),
  note: z.string().nullable(),
  actorUserId: z.uuid().nullable(),
  createdAt: isoDateTime,
});
export const ledgerPageResponse = pageOf(ledgerEntryResponse);
export type LedgerPageResponse = z.infer<typeof ledgerPageResponse>;
export const adjustCreditsRequest = z.object({
  delta: z
    .number()
    .int()
    .refine((value) => value !== 0, 'delta must not be zero.'),
  note: z.string().min(1),
});
export type AdjustCreditsRequest = z.infer<typeof adjustCreditsRequest>;
export const adjustCreditsResponse = z.object({ entryId: z.uuid(), balance: z.number() });
export type AdjustCreditsResponse = z.infer<typeof adjustCreditsResponse>;
