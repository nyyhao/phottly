import {
  WINBACK_DISCOUNT_PERCENT,
  WINBACK_WINDOW_MS,
  isWithinWinbackWindow as isWithinWinbackWindowDomain,
  winbackDiscountedPriceUsd,
} from '@/server/contexts/billing/domain/models/winback';
export { WINBACK_DISCOUNT_PERCENT };
export { WINBACK_WINDOW_MS };
export function isWithinWinbackWindow(
  createdAt: string | number | Date | null | undefined,
  now: number = Date.now(),
): boolean {
  if (createdAt == null) return false;
  const createdMs = createdAt instanceof Date ? createdAt.getTime() : new Date(createdAt).getTime();
  if (!Number.isFinite(createdMs)) return false;
  return isWithinWinbackWindowDomain(new Date(createdMs), new Date(now));
}
export function winbackWindowRemainingMs(
  createdAt: string | number | Date | null | undefined,
  now: number = Date.now(),
): number {
  if (createdAt == null) return 0;
  const createdMs = createdAt instanceof Date ? createdAt.getTime() : new Date(createdAt).getTime();
  if (!Number.isFinite(createdMs)) return 0;
  return Math.max(0, createdMs + WINBACK_WINDOW_MS - now);
}
export { winbackDiscountedPriceUsd as winbackDiscountedPrice };
