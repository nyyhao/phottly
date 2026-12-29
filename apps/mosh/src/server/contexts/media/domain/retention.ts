import { MEDIA_RETENTION_DAYS } from '@/config/media-retention';
import type { AssetOrigin, AssetPurpose } from './vocabulary';
const DAY_MS = 24 * 60 * 60 * 1000;
export function retentionDays(_purpose: AssetPurpose, _origin: AssetOrigin): number {
  return MEDIA_RETENTION_DAYS;
}
export function computeExpiresAt(purpose: AssetPurpose, origin: AssetOrigin, writtenAt: Date): Date {
  return new Date(writtenAt.getTime() + retentionDays(purpose, origin) * DAY_MS);
}
