import type { Clock, UnitOfWork } from '@/server/kernel/application/ports';
import type { LedgerEntryId } from '@/server/kernel/domain/brand';
import { dueSubscriptionGrants } from '../domain/models/subscription-grants';
import { billingErrors } from './errors';
import type { CreditsLedgerPort, SubscriptionRepository } from './ports';
export type GrantDueSubscriptionCreditsCommand = {
  readonly subscriptionId: string;
  readonly periodStart: Date;
};
export type GrantDueSubscriptionCreditsResult =
  | {
      readonly granted: true;
      readonly entryId: LedgerEntryId;
      readonly balance: number;
    }
  | {
      readonly granted: false;
    };
export type GrantDueSubscriptionCreditsDeps = {
  readonly uow: UnitOfWork;
  readonly subscriptions: SubscriptionRepository;
  readonly credits: CreditsLedgerPort;
  readonly clock: Clock;
};
export const makeGrantDueSubscriptionCredits =
  (deps: GrantDueSubscriptionCreditsDeps) =>
  async (command: GrantDueSubscriptionCreditsCommand): Promise<GrantDueSubscriptionCreditsResult> =>
    deps.uow.run(async (tx) => {
      const subscription = await deps.subscriptions.getById(command.subscriptionId, tx);
      if (!subscription) throw billingErrors.subscriptionNotFound(command.subscriptionId);
      const due = dueSubscriptionGrants(subscription, deps.clock.now()).find(
        (grant) => grant.periodStart.getTime() === command.periodStart.getTime(),
      );
      if (!due) return { granted: false };
      const grant = await deps.credits.grant(tx, {
        userId: subscription.userId,
        amount: due.credits,
        reason: 'subscription_grant',
        reference: { type: 'subscription_period', id: due.grantKey },
        idempotencyKey: due.grantKey,
      });
      return { granted: true, entryId: grant.entryId, balance: grant.balance };
    });
