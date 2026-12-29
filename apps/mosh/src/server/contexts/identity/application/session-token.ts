import { createHmac, timingSafeEqual } from 'node:crypto';
import type { UserId } from '@/server/kernel/domain/brand';
export type SessionTokenClaims = {
  readonly userId: UserId;
  readonly expiresAt: Date;
};
export function verifySessionToken(token: string, secret: string, now: Date): SessionTokenClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerPart, payloadPart, signaturePart] = parts as [string, string, string];
  const header = decodeJsonPart(headerPart);
  if (!isRecord(header) || header.alg !== 'HS256') return null;
  const expectedSignature = createHmac('sha256', secret)
    .update(`${headerPart}.${payloadPart}`)
    .digest('base64url');
  if (!timingSafeEqualStrings(expectedSignature, signaturePart)) return null;
  const payload = decodeJsonPart(payloadPart);
  if (!isRecord(payload)) return null;
  const { sub, aud, exp } = payload;
  if (typeof sub !== 'string' || sub.length === 0) return null;
  if (aud !== 'authenticated') return null;
  if (typeof exp !== 'number' || !Number.isFinite(exp)) return null;
  const expiresAt = new Date(exp * 1000);
  if (expiresAt.getTime() <= now.getTime()) return null;
  return { userId: sub as UserId, expiresAt };
}
function decodeJsonPart(base64Url: string): unknown {
  try {
    return JSON.parse(Buffer.from(base64Url, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}
