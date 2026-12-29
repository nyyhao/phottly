import { createHmac, timingSafeEqual } from 'node:crypto';
import type { IdentityKind } from '../domain/vocabulary';
import { normalizeEmail } from '../domain/identity-normalization';
export function hashIdentity(secret: string, kind: IdentityKind, value: string): string {
  const normalized = kind === 'email' ? normalizeEmail(value) : value.trim();
  return createHmac('sha256', secret).update(`${kind}:${normalized}`).digest('hex');
}
export function identityHashMatches(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
