import { isSubscriptionPlanId, type SubscriptionPlanId } from '@/config/subscription-plans';
const STORAGE_KEY = 'phottly_pending_subscription_plan';
export const APP_UPGRADE_ENTRY_PATH = '/app/ai-studio';
export function buildAppUpgradeUrl(planId: SubscriptionPlanId): string {
  const params = new URLSearchParams({ upgrade: '1', planId });
  return `${APP_UPGRADE_ENTRY_PATH}?${params.toString()}`;
}
export function peekPendingSubscriptionPlan(): SubscriptionPlanId | null {
  if (typeof window === 'undefined') return null;
  const raw = sessionStorage.getItem(STORAGE_KEY);
  return isSubscriptionPlanId(raw) ? raw : null;
}
export function clearPendingSubscriptionPlan(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(STORAGE_KEY);
}
export function parseSubscriptionPlanIdFromSearchParam(
  value: string | null | undefined,
): SubscriptionPlanId | null {
  return isSubscriptionPlanId(value) ? value : null;
}
