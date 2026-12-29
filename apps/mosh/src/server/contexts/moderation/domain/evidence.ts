import type { UserId } from '@/server/kernel/domain/brand';
import { moderationDomainErrors } from './errors';
import type { HoldBasis } from './vocabulary';
export type Evidence = {
  readonly id: string;
  readonly subjectUserId: UserId;
  readonly emailHmac: string;
  readonly email: string | null;
  readonly severity: string;
  readonly reason: string;
  readonly category: string;
  readonly promptExcerpt: string | null;
  readonly matchedTerms: readonly string[] | null;
  readonly evidence: Readonly<Record<string, unknown>>;
  readonly holdBasis: HoldBasis;
  readonly holdExpiresAt: Date;
  readonly reviewDueAt: Date;
  readonly releasedAt: Date | null;
  readonly releasedBy: UserId | null;
  readonly releaseNote: string | null;
  readonly capturedAt: Date;
  readonly capturedReason: string;
};
export type CreateEvidenceInput = Omit<Evidence, 'releasedAt' | 'releasedBy' | 'releaseNote'>;
export function createEvidence(input: CreateEvidenceInput): Evidence {
  if (input.holdExpiresAt <= input.capturedAt) {
    throw moderationDomainErrors.invalidEvidenceWindow('Evidence must be held past the moment it was captured.', {
      capturedAt: input.capturedAt,
      holdExpiresAt: input.holdExpiresAt,
    });
  }
  if (input.reviewDueAt > input.holdExpiresAt) {
    throw moderationDomainErrors.invalidEvidenceWindow('The review date cannot be after the hold expires.', {
      reviewDueAt: input.reviewDueAt,
      holdExpiresAt: input.holdExpiresAt,
    });
  }
  return { ...input, releasedAt: null, releasedBy: null, releaseNote: null };
}
