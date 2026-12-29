import type { Actor, Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { PLAN_CATALOG, type PlanTier } from '../domain/models/plan-catalog';
import type { Subscription } from '../domain/models/subscription';
import type { BillingCycle } from '../domain/vocabulary';
import { billingErrors } from './errors';
import type { SubscriptionRepository } from './ports';
export type AdminGrantCompSubscriptionCommand = {
  readonly userId: UserId;
  readonly planTier: PlanTier;
  readonly billingCycle: BillingCycle;
  readonly periodStart: Date;
  readonly periodEnd: Date;
};
export type AdminGrantCompSubscriptionDeps = {
  readonly uow: UnitOfWork;
  readonly subscriptions: SubscriptionRepository;
  readonly ids: IdGenerator;
  readonly clock: Clock;
};
export const makeAdminGrantCompSubscription =
  (deps: AdminGrantCompSubscriptionDeps) =>
  async (actor: Actor, command: AdminGrantCompSubscriptionCommand): Promise<Subscription> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw billingErrors.adminRequired();
    const entry = PLAN_CATALOG[command.planTier];
    return deps.uow.run((tx) =>
      deps.subscriptions.insert(tx, {
        id: deps.ids.newId(),
        userId: command.userId,
        provider: 'manual',
        providerSubscriptionId: null,
        providerCustomerId: null,
        providerProductId: null,
        grantedBy: actor.userId,
        store: null,
        planTier: command.planTier,
        billingCycle: command.billingCycle,
        monthlyCredits: entry.monthlyCredits,
        status: 'active',
        currentPeriodStart: command.periodStart,
        currentPeriodEnd: command.periodEnd,
        cancelAtPeriodEnd: false,
        canceledAt: null,
        environment: 'production',
        originalTransactionId: null,
      }),
    );
  };
