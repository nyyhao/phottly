export const PROVIDERS = ['stripe', 'revenuecat', 'manual'] as const;
export type Provider = (typeof PROVIDERS)[number];
export const STORES = ['app_store', 'play_store', 'stripe'] as const;
export type Store = (typeof STORES)[number];
export const ENVIRONMENTS = ['production', 'sandbox'] as const;
export type Environment = (typeof ENVIRONMENTS)[number];
export const BILLING_CYCLES = ['weekly', 'monthly', 'yearly'] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];
export function isBillingCycle(value: string): value is BillingCycle {
  return (BILLING_CYCLES as readonly string[]).includes(value);
}
export const SUBSCRIPTION_STATUSES = ['active', 'past_due', 'canceled', 'unpaid', 'trialing', 'paused'] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];
export const ACTIVE_SUBSCRIPTION_STATUSES = [
  'active',
  'trialing',
] as const satisfies readonly SubscriptionStatus[];
export const PURCHASE_STATUSES = ['completed', 'refunded', 'partially_refunded'] as const;
export type PurchaseStatus = (typeof PURCHASE_STATUSES)[number];
export const REFUND_KINDS = ['refund', 'dispute'] as const;
export type RefundKind = (typeof REFUND_KINDS)[number];
export const WEBHOOK_EVENT_STATUSES = ['processing', 'processed', 'failed'] as const;
export type WebhookEventStatus = (typeof WEBHOOK_EVENT_STATUSES)[number];
export const ALLOWANCES = ['maison_regen'] as const;
export type Allowance = (typeof ALLOWANCES)[number];
export const MODE_ENTITLEMENTS = ['ultrareal_modes', 'video', 'image_to_json'] as const;
export type ModeEntitlement = (typeof MODE_ENTITLEMENTS)[number];
export const DISPUTE_TYPES = ['payment', 'license', 'credits', 'moderation', 'technical'] as const;
export type DisputeType = (typeof DISPUTE_TYPES)[number];
export const DISPUTE_STATUSES = ['open', 'in_review', 'resolved', 'closed'] as const;
export type DisputeStatus = (typeof DISPUTE_STATUSES)[number];
export const DISPUTE_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type DisputePriority = (typeof DISPUTE_PRIORITIES)[number];
