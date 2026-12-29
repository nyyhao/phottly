import { hasCurrentAiConsent } from '@/contracts/consent';
import type { MeResponse } from '@/contracts/accounts';
import { mapAccountSummary } from '@/server/contexts/accounts/interface/http/routes';
import { mapSubscriptionSummary } from '@/server/contexts/billing/interface/http/routes';
import type { Actor } from '@/server/kernel/application/ports';
import { getApp, type App } from '../app';
import { defineRoute } from '../http';
export type MeDeps = {
  readonly accounts: Pick<App['accounts'], 'getAccountSummary'>;
  readonly identity: Pick<App['identity'], 'getRole' | 'getIdentitySummary'>;
  readonly billing: Pick<App['billing'], 'getSubscriptionSummary'>;
  readonly credits: Pick<App['credits'], 'getBalance'>;
};
export async function composeMeSummary(
  deps: MeDeps,
  actor: Extract<
    Actor,
    {
      kind: 'user';
    }
  >,
): Promise<MeResponse> {
  const [summary, role, identity, subscription, balance] = await Promise.all([
    deps.accounts.getAccountSummary(actor),
    deps.identity.getRole(actor.userId),
    deps.identity.getIdentitySummary(actor.userId),
    deps.billing.getSubscriptionSummary(actor),
    deps.credits.getBalance(actor),
  ]);
  return {
    ...mapAccountSummary(summary),
    email: identity.email,
    displayName: identity.displayName ?? identity.email ?? 'User',
    registeredAt: identity.createdAt.toISOString(),
    role,
    gates: {
      aiConsent: hasCurrentAiConsent(summary.consents.ai_data_processing),
      age: summary.age.meetsMinimumAge,
    },
    subscription: mapSubscriptionSummary(subscription),
    creditsBalance: balance,
  };
}
export const getMe = defineRoute({
  access: 'user',
  handle: ({ actor }) => composeMeSummary(getApp(), actor),
});
