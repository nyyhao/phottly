import type { BillingCycle, SubscriptionStatus } from '../vocabulary';
export const WINBACK_COUPON_ID = 'WINBACK25M';
export const WINBACK_DISCOUNT_PERCENT = 25;
export const WINBACK_WINDOW_MS = 24 * 60 * 60 * 1000;
export const WINBACK_DISQUALIFYING_STATUSES = [
  'active',
  'trialing',
  'past_due',
  'unpaid',
  'paused',
] as const satisfies readonly SubscriptionStatus[];
export function isWithinWinbackWindow(accountCreatedAt: Date, now: Date): boolean {
  const elapsedMs = now.getTime() - accountCreatedAt.getTime();
  return elapsedMs >= 0 && elapsedMs < WINBACK_WINDOW_MS;
}
export type WinbackEligibilityInput = {
  readonly billingCycle: BillingCycle;
  readonly accountCreatedAt: Date;
  readonly hasPriorLiveSubscription: boolean;
};
export function isEligibleForWinback(input: WinbackEligibilityInput, now: Date): boolean {
  return (
    input.billingCycle === 'monthly' &&
    isWithinWinbackWindow(input.accountCreatedAt, now) &&
    !input.hasPriorLiveSubscription
  );
}
export function winbackDiscountedPriceUsd(priceUsd: number): number {
  return Math.round(priceUsd * (1 - WINBACK_DISCOUNT_PERCENT / 100) * 100) / 100;
}
