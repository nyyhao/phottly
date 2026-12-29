import { createHash } from 'node:crypto';
export function hashDisposableDomain(domain: string): string {
  return createHash('sha256').update(domain.trim().toLowerCase(), 'utf8').digest('hex');
}
