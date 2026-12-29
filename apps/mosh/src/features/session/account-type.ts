import type { z } from 'zod';
import type { planTierSchema, SubscriptionSummaryResponse } from '@/contracts/billing';
import type { RoleContract } from '@/contracts/identity';
export type AccountType = 'admin' | 'user' | z.infer<typeof planTierSchema>;
export function accountTypeFor(account: {
  role: RoleContract;
  subscription: SubscriptionSummaryResponse;
}): AccountType {
  const { role, subscription } = account;
  return role === 'admin' ? 'admin' : subscription.hasActiveSubscription ? subscription.planTier : 'user';
}
