import type { Transaction } from '@/server/kernel/application/ports';
import { AppError } from '@/server/kernel/domain/errors';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { rewardsErrors } from '../errors';
import type {
  CreditsPort,
  EntitlementsPort,
  FeedbackGiftRecord,
  FeedbackGiftRepository,
  StreakClaimRecord,
  StreakClaimRepository,
  StreakRecord,
  StreakRepository,
  SubscriptionEligibility,
  UsagePort,
} from '../ports';
export function inMemoryStreaks(): StreakRepository & {
  seed(record: StreakRecord): void;
} {
  const rows = new Map<UserId, StreakRecord>();
  return {
    seed: (record) => rows.set(record.userId, record),
    lockForUpdate: async (_tx: Transaction, userId: UserId) => {
      const existing = rows.get(userId);
      if (existing) return existing;
      const created: StreakRecord = {
        userId,
        currentStreak: 0,
        longestStreak: 0,
        lastClaimedOn: null,
        updatedAt: new Date(0),
      };
      rows.set(userId, created);
      return created;
    },
    save: async (_tx: Transaction, record: StreakRecord) => {
      rows.set(record.userId, record);
    },
    get: async (userId: UserId) => rows.get(userId) ?? null,
  };
}
export function inMemoryStreakClaims(): StreakClaimRepository & {
  all(): readonly StreakClaimRecord[];
} {
  const claims: StreakClaimRecord[] = [];
  return {
    all: () => claims,
    insert: async (_tx: Transaction, claim: StreakClaimRecord) => {
      if (claims.some((existing) => existing.userId === claim.userId && existing.claimedOn === claim.claimedOn)) {
        throw new AppError(
          'conflict',
          'rewards.already_claimed_today',
          'The daily bonus was already claimed today.',
        );
      }
      claims.push(claim);
    },
    sumCredits: async (userId: UserId) =>
      claims.filter((claim) => claim.userId === userId).reduce((total, claim) => total + claim.credits, 0),
  };
}
export function inMemoryFeedbackGifts(): FeedbackGiftRepository & {
  all(): readonly FeedbackGiftRecord[];
} {
  const rows = new Map<UserId, FeedbackGiftRecord>();
  return {
    all: () => [...rows.values()],
    get: async (userId: UserId) => rows.get(userId) ?? null,
    insert: async (_tx: Transaction, record: FeedbackGiftRecord) => {
      if (rows.has(record.userId)) throw rewardsErrors.feedbackAlreadyClaimed();
      rows.set(record.userId, record);
    },
    delete: async (_tx: Transaction, userId: UserId) => {
      const existing = rows.get(userId) ?? null;
      rows.delete(userId);
      return existing;
    },
  };
}
export function inMemoryCreditsPort(): CreditsPort & {
  balances: Map<UserId, number>;
} {
  const balances = new Map<UserId, number>();
  const grantsByKey = new Map<
    string,
    {
      entryId: LedgerEntryId;
      balance: number;
    }
  >();
  const reclaimsByKey = new Map<
    string,
    {
      entryId: LedgerEntryId;
      balance: number;
    }
  >();
  let nextEntryId = 1;
  return {
    balances,
    grantReward: async (_tx, movement) => {
      const existing = grantsByKey.get(movement.idempotencyKey);
      if (existing) return existing;
      const balance = (balances.get(movement.userId) ?? 0) + movement.amount;
      balances.set(movement.userId, balance);
      const result = { entryId: `entry-${nextEntryId++}` as LedgerEntryId, balance };
      grantsByKey.set(movement.idempotencyKey, result);
      return result;
    },
    reclaimReward: async (_adminUserId, _tx, movement) => {
      const existing = reclaimsByKey.get(movement.idempotencyKey);
      if (existing) return existing;
      const current = balances.get(movement.userId) ?? 0;
      if (movement.amount > current) {
        throw new AppError('payment_required', 'credits.insufficient', 'Not enough credits for this.', {
          details: { userId: movement.userId, balance: current, requested: movement.amount },
        });
      }
      const balance = current - movement.amount;
      balances.set(movement.userId, balance);
      const result = { entryId: `entry-${nextEntryId++}` as LedgerEntryId, balance };
      reclaimsByKey.set(movement.idempotencyKey, result);
      return result;
    },
  };
}
export function fakeEntitlements(
  bySubscriptionUserId: ReadonlyMap<UserId, SubscriptionEligibility> = new Map(),
): EntitlementsPort {
  return {
    subscriptionEligibility: async (userId) =>
      bySubscriptionUserId.get(userId) ?? { hasActiveSubscription: false, planTier: null },
  };
}
export function fakeUsage(byUserId: ReadonlyMap<UserId, number> = new Map()): UsagePort {
  return { successfulRunCount: async (userId) => byUserId.get(userId) ?? 0 };
}
