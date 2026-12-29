import { useSyncExternalStore } from 'react';
import { WINBACK_DISCOUNT_PERCENT, winbackDiscountedPrice } from './winback-offer-constants';
const STORAGE_KEY = 'phottly_winback_offer';
const SESSION_SHOWN_KEY = 'phottly_winback_offer_shown';
export { WINBACK_DISCOUNT_PERCENT, winbackDiscountedPrice };
const WINBACK_COUNTDOWN_MS = 24 * 60 * 60 * 1000;
const WINBACK_OFFER_CHANGED_EVENT = 'phottly:winback-offer-changed';
export const WINBACK_OFFER_OPEN_EVENT = 'phottly:winback-offer-open';
type WinbackOfferState = {
  unlockedAt: number;
};
function notifyChanged(): void {
  window.dispatchEvent(new Event(WINBACK_OFFER_CHANGED_EVENT));
}
function peekWinbackOffer(): WinbackOfferState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      unlockedAt?: unknown;
    };
    if (typeof parsed?.unlockedAt !== 'number' || !Number.isFinite(parsed.unlockedAt)) {
      return null;
    }
    return { unlockedAt: parsed.unlockedAt };
  } catch {
    return null;
  }
}
export function unlockWinbackOffer(): void {
  if (typeof window === 'undefined') return;
  if (peekWinbackOffer()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ unlockedAt: Date.now() }));
  } catch {
    return;
  }
  notifyChanged();
}
export function rearmWinbackOfferIfExpired(): void {
  if (typeof window === 'undefined') return;
  const offer = peekWinbackOffer();
  if (!offer) return;
  if (Date.now() - offer.unlockedAt < WINBACK_COUNTDOWN_MS) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ unlockedAt: Date.now() }));
  } catch {
    return;
  }
  notifyChanged();
}
export function clearWinbackOffer(): void {
  if (typeof window === 'undefined') return;
  let existed: boolean;
  try {
    existed = window.localStorage.getItem(STORAGE_KEY) !== null;
    window.localStorage.removeItem(STORAGE_KEY);
    window.sessionStorage.removeItem(SESSION_SHOWN_KEY);
  } catch {
    return;
  }
  if (existed) notifyChanged();
}
export function hasWinbackShownThisSession(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.sessionStorage.getItem(SESSION_SHOWN_KEY) === '1';
  } catch {
    return true;
  }
}
export function markWinbackShownThisSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_SHOWN_KEY, '1');
  } catch {}
}
export function openWinbackOfferModal(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(WINBACK_OFFER_OPEN_EVENT));
}
export function formatWinbackPrice(price: number): string {
  return Number.isInteger(price) ? String(price) : price.toFixed(2);
}
function subscribeToOffer(callback: () => void): () => void {
  window.addEventListener(WINBACK_OFFER_CHANGED_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(WINBACK_OFFER_CHANGED_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}
function getUnlockedSnapshot(): boolean {
  return peekWinbackOffer() !== null;
}
function getServerUnlockedSnapshot(): boolean {
  return false;
}
export function useWinbackOfferUnlocked(): boolean {
  return useSyncExternalStore(subscribeToOffer, getUnlockedSnapshot, getServerUnlockedSnapshot);
}
