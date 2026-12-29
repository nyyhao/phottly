export const WEB_CREDIT_PACK_IDS = ['credits-1000', 'credits-5000', 'credits-10000', 'credits-15000'] as const;
export type WebCreditPackId = (typeof WEB_CREDIT_PACK_IDS)[number];
export type WebCreditPack = {
  readonly id: WebCreditPackId;
  readonly name: string;
  readonly credits: number;
  readonly priceUsd: number;
};
export const WEB_CREDIT_PACKS: readonly WebCreditPack[] = [
  { id: 'credits-1000', name: 'Tiny Pack', credits: 1000, priceUsd: 4.99 },
  { id: 'credits-5000', name: 'Starter Pack', credits: 5000, priceUsd: 19.99 },
  { id: 'credits-10000', name: 'Pro Pack', credits: 10000, priceUsd: 39.99 },
  { id: 'credits-15000', name: 'Studio Pack', credits: 15000, priceUsd: 59.99 },
];
export function isWebCreditPackId(value: string): value is WebCreditPackId {
  return (WEB_CREDIT_PACK_IDS as readonly string[]).includes(value);
}
export function webCreditPack(id: WebCreditPackId): WebCreditPack {
  return WEB_CREDIT_PACKS.find((pack) => pack.id === id)!;
}
export const MOBILE_CREDIT_PACK_IDS = ['credits-2500', 'credits-6500', 'credits-14000', 'credits-30000'] as const;
export type MobileCreditPackId = (typeof MOBILE_CREDIT_PACK_IDS)[number];
export type MobileCreditPack = {
  readonly id: MobileCreditPackId;
  readonly productId: string;
  readonly credits: number;
  readonly priceUsd: number;
};
export const MOBILE_CREDIT_PACKS: readonly MobileCreditPack[] = [
  { id: 'credits-2500', productId: 'studio_credits_2500', credits: 2500, priceUsd: 7.99 },
  { id: 'credits-6500', productId: 'studio_credits_6500', credits: 6500, priceUsd: 19.99 },
  { id: 'credits-14000', productId: 'studio_credits_14000', credits: 14000, priceUsd: 39.99 },
  { id: 'credits-30000', productId: 'studio_credits_30000', credits: 30000, priceUsd: 79.99 },
];
export function findMobileCreditPack(productId: string): MobileCreditPack | null {
  return MOBILE_CREDIT_PACKS.find((pack) => productIdMatches(productId, pack.productId)) ?? null;
}
function normalizeProductId(value: string): string {
  return value.trim().toLowerCase().split('.').pop()?.replace(/-/g, '_') ?? '';
}
function productIdMatches(candidate: string, productId: string): boolean {
  const normalizedCandidate = normalizeProductId(candidate);
  const normalizedProductId = normalizeProductId(productId);
  return (
    candidate === productId ||
    normalizedCandidate === normalizedProductId ||
    normalizedCandidate.endsWith(`_${normalizedProductId}`)
  );
}
