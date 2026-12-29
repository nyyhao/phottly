import type { UserId } from '@/server/kernel/domain/brand';
import { moderationDomainErrors } from './errors';
import type { IdentityKind, ModerationSeverity } from './vocabulary';
export type BlockedIdentity = {
  readonly id: string;
  readonly kind: IdentityKind;
  readonly identityHmac: string;
  readonly reason: string;
  readonly severity: ModerationSeverity;
  readonly permanent: boolean;
  readonly expiresAt: Date | null;
  readonly originUserId: UserId | null;
  readonly evidenceId: string | null;
  readonly createdAt: Date;
  readonly liftedAt: Date | null;
  readonly liftedBy: UserId | null;
};
export type CreateBlockedIdentityInput = {
  readonly id: string;
  readonly kind: IdentityKind;
  readonly identityHmac: string;
  readonly reason: string;
  readonly severity: ModerationSeverity;
  readonly permanent: boolean;
  readonly expiresAt: Date | null;
  readonly originUserId: UserId | null;
  readonly evidenceId: string | null;
  readonly createdAt: Date;
};
export function createBlockedIdentity(input: CreateBlockedIdentityInput): BlockedIdentity {
  if (!input.permanent && input.expiresAt === null) {
    throw moderationDomainErrors.invalidIdentityBlockWindow('A non-permanent identity block needs an expiry.');
  }
  return { ...input, liftedAt: null, liftedBy: null };
}
export function isBlockActive(
  block: Pick<BlockedIdentity, 'liftedAt' | 'permanent' | 'expiresAt'>,
  now: Date,
): boolean {
  if (block.liftedAt !== null) return false;
  return block.permanent || block.expiresAt === null || block.expiresAt > now;
}
