import type { Page } from '@/server/kernel/application/cursor';
import type { Transaction } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import type { ConsentRecord } from '../domain/consent';
import type { Preferences } from '../domain/preferences';
import type {
  Audience,
  AgeVerificationMethod,
  ConsentKind,
  DeletionOutcome,
  RetainedCategory,
} from '../domain/vocabulary';
export type ProfileRecord = {
  readonly userId: UserId;
  readonly audience: Audience;
  readonly audienceSetAt: Date | null;
  readonly onboardedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};
export interface ProfileRepository {
  ensure(tx: Transaction, userId: UserId): Promise<void>;
  get(userId: UserId, tx?: Transaction): Promise<ProfileRecord | null>;
  setAudience(tx: Transaction, userId: UserId, audience: Audience, setAt: Date): Promise<void>;
  setOnboardedAt(tx: Transaction, userId: UserId, onboardedAt: Date): Promise<void>;
  list(filter: { readonly cursor?: string; readonly limit: number }): Promise<Page<ProfileRecord>>;
  count(): Promise<number>;
}
export interface ConsentRepository {
  insert(tx: Transaction, record: ConsentRecord): Promise<void>;
  getCurrent(userId: UserId, kind: ConsentKind, tx?: Transaction): Promise<ConsentRecord | null>;
  listHistory(userId: UserId, tx?: Transaction): Promise<readonly ConsentRecord[]>;
}
export type AgeVerificationRecord = {
  readonly userId: UserId;
  readonly birthDate: string | null;
  readonly method: AgeVerificationMethod;
  readonly verifiedAt: Date;
};
export interface AgeVerificationRepository {
  get(userId: UserId, tx?: Transaction): Promise<AgeVerificationRecord | null>;
  upsert(tx: Transaction, record: AgeVerificationRecord): Promise<void>;
}
export type PreferencesRecord = Preferences & {
  readonly userId: UserId;
  readonly updatedAt: Date;
};
export interface PreferencesRepository {
  get(userId: UserId, tx?: Transaction): Promise<PreferencesRecord | null>;
  upsert(tx: Transaction, userId: UserId, preferences: Preferences): Promise<void>;
}
export type TeaserClaimRecord = {
  readonly userId: UserId;
  readonly claimedAt: Date;
  readonly runId: RunId | null;
};
export interface TeaserClaimRepository {
  get(userId: UserId, tx?: Transaction): Promise<TeaserClaimRecord | null>;
  claim(tx: Transaction, userId: UserId, runId: RunId, claimedAt: Date): Promise<void>;
  release(tx: Transaction, userId: UserId, runId: RunId): Promise<void>;
}
export type DeletionRequestRecord = {
  readonly id: string;
  readonly subjectUserId: UserId;
  readonly emailHmac: string;
  readonly requestedAt: Date;
  readonly completedAt: Date | null;
  readonly outcome: DeletionOutcome;
  readonly retainedCategories: readonly RetainedCategory[];
  readonly evidenceId: string | null;
  readonly notes: string | null;
};
export type DeletionRequestCompletion = {
  readonly outcome: Exclude<DeletionOutcome, 'pending'>;
  readonly retainedCategories: readonly RetainedCategory[];
  readonly evidenceId: string | null;
  readonly completedAt: Date;
  readonly notes: string | null;
};
export interface DeletionRequestRepository {
  insert(record: DeletionRequestRecord): Promise<void>;
  complete(id: string, patch: DeletionRequestCompletion): Promise<void>;
}
export type AccountErasureResult = {
  readonly retainedCategories: readonly RetainedCategory[];
  readonly evidenceId: string | null;
};
export interface AccountErasure {
  erase(userId: UserId): Promise<AccountErasureResult>;
}
export interface AccountDataContributor {
  readonly section: string;
  collect(userId: UserId): Promise<unknown>;
}
