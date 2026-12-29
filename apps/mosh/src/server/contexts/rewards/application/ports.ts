import type { Transaction } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import type { FeedbackGiftSource } from '../domain/vocabulary';
export type StreakRecord = {
  readonly userId: UserId;
  readonly currentStreak: number;
  readonly longestStreak: number;
  readonly lastClaimedOn: string | null;
  readonly updatedAt: Date;
};
export interface StreakRepository {
  lockForUpdate(tx: Transaction, userId: UserId): Promise<StreakRecord>;
  save(tx: Transaction, record: StreakRecord): Promise<void>;
  get(userId: UserId): Promise<StreakRecord | null>;
}
export type StreakClaimRecord = {
  readonly id: string;
  readonly userId: UserId;
  readonly claimedOn: string;
  readonly streakDay: number;
  readonly credits: number;
  readonly ledgerEntryId: LedgerEntryId;
  readonly claimedAt: Date;
};
export interface StreakClaimRepository {
  insert(tx: Transaction, claim: StreakClaimRecord): Promise<void>;
  sumCredits(userId: UserId): Promise<number>;
}
export type FeedbackGiftRecord = {
  readonly userId: UserId;
  readonly rating: number;
  readonly message: string;
  readonly improvement: string | null;
  readonly credits: number;
  readonly planTier: string | null;
  readonly source: FeedbackGiftSource;
  readonly successfulRunsAtClaim: number | null;
  readonly ledgerEntryId: LedgerEntryId | null;
  readonly claimedAt: Date;
};
export interface FeedbackGiftRepository {
  get(userId: UserId, tx?: Transaction): Promise<FeedbackGiftRecord | null>;
  insert(tx: Transaction, record: FeedbackGiftRecord): Promise<void>;
  delete(tx: Transaction, userId: UserId): Promise<FeedbackGiftRecord | null>;
}
export type RewardReason = 'streak_reward' | 'feedback_reward';
export type GrantRewardMovement = {
  readonly userId: UserId;
  readonly amount: number;
  readonly reason: RewardReason;
  readonly reference: {
    readonly type: 'streak_claim' | 'feedback_gift';
    readonly id: string;
  };
  readonly idempotencyKey: string;
};
export type ReclaimRewardMovement = {
  readonly userId: UserId;
  readonly amount: number;
  readonly note: string;
  readonly idempotencyKey: string;
};
export type CreditsMovementResult = {
  readonly entryId: LedgerEntryId;
  readonly balance: number;
};
export interface CreditsPort {
  grantReward(tx: Transaction, movement: GrantRewardMovement): Promise<CreditsMovementResult>;
  reclaimReward(
    adminUserId: UserId,
    tx: Transaction,
    movement: ReclaimRewardMovement,
  ): Promise<CreditsMovementResult>;
}
export type SubscriptionEligibility = {
  readonly hasActiveSubscription: boolean;
  readonly planTier: string | null;
};
export interface EntitlementsPort {
  subscriptionEligibility(userId: UserId): Promise<SubscriptionEligibility>;
}
export interface UsagePort {
  successfulRunCount(userId: UserId): Promise<number>;
}
