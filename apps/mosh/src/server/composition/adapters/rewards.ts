import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { makeGetEntitlements } from '@/server/contexts/billing';
import type { makeAdjust, makeGrant } from '@/server/contexts/credits';
import type { createSuccessfulRunCount } from '@/server/contexts/generation/infrastructure/db/successful-run-count';
import type { CreditsPort, EntitlementsPort, UsagePort } from '@/server/contexts/rewards';
export type RewardsCreditsAdapterDeps = {
  readonly grant: ReturnType<typeof makeGrant>;
  readonly adjust: ReturnType<typeof makeAdjust>;
};
function adminActorFor(userId: UserId): Actor {
  return { kind: 'user', userId, isAdmin: true };
}
export function makeRewardsCreditsPort(deps: RewardsCreditsAdapterDeps): CreditsPort {
  return {
    grantReward: (tx, movement) => deps.grant(movement, tx),
    reclaimReward: (adminUserId, tx, movement) =>
      deps.adjust(
        adminActorFor(adminUserId),
        {
          userId: movement.userId,
          delta: -movement.amount,
          note: movement.note,
          idempotencyKey: movement.idempotencyKey,
        },
        tx,
      ),
  };
}
export type RewardsBillingAdapterDeps = {
  readonly getEntitlements: ReturnType<typeof makeGetEntitlements>;
};
export function makeRewardsEntitlementsPort(deps: RewardsBillingAdapterDeps): EntitlementsPort {
  return {
    async subscriptionEligibility(userId) {
      const entitlements = await deps.getEntitlements(userId);
      return { hasActiveSubscription: entitlements.hasActiveSubscription, planTier: entitlements.planTier };
    },
  };
}
export type RewardsUsageAdapterDeps = {
  readonly successfulRunCount: ReturnType<typeof createSuccessfulRunCount>;
};
export function makeRewardsUsagePort(deps: RewardsUsageAdapterDeps): UsagePort {
  return { successfulRunCount: deps.successfulRunCount };
}
