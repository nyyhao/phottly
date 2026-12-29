const ASSET_EXPIRY_SOON_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
type AssetExpiry = {
  expired: boolean;
  expiringSoon: boolean;
  daysLeft: number | null;
  expiresAt: string | null;
};
const NOT_EXPIRING: AssetExpiry = {
  expired: false,
  expiringSoon: false,
  daysLeft: null,
  expiresAt: null,
};
export function getAssetExpiry(expiresAt: string | null | undefined, now: number = Date.now()): AssetExpiry {
  if (typeof expiresAt !== 'string' || expiresAt.length === 0) return NOT_EXPIRING;
  const at = Date.parse(expiresAt);
  if (!Number.isFinite(at)) return NOT_EXPIRING;
  const msLeft = at - now;
  const daysLeft = Math.ceil(msLeft / DAY_MS);
  return {
    expired: msLeft <= 0,
    expiringSoon: msLeft > 0 && daysLeft <= ASSET_EXPIRY_SOON_DAYS,
    daysLeft,
    expiresAt,
  };
}
export function isAssetExpired(expiresAt: string | null | undefined, now: number = Date.now()): boolean {
  return getAssetExpiry(expiresAt, now).expired;
}
