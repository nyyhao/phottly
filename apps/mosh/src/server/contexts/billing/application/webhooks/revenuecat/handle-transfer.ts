import type { Clock, UnitOfWork } from '@/server/kernel/application/ports';
import type { RevenueCatTransfer, SubscriptionRepository } from '../../ports';
import { isUuid } from '../shared/is-uuid';
export type HandleTransferDeps = {
  readonly uow: UnitOfWork;
  readonly subscriptions: SubscriptionRepository;
  readonly clock: Clock;
};
export const makeHandleTransfer =
  (deps: HandleTransferDeps) =>
  async (data: RevenueCatTransfer): Promise<void> => {
    const stillOwned = new Set(data.transferredTo.filter(isUuid));
    const previousOwners = data.transferredFrom.filter((id) => isUuid(id) && !stillOwned.has(id));
    for (const previousOwnerId of previousOwners) {
      const rows = await deps.subscriptions.listByProviderCustomerId('revenuecat', previousOwnerId);
      for (const row of rows) {
        await deps.uow.run((tx) =>
          deps.subscriptions.save(tx, {
            ...row,
            status: 'canceled',
            cancelAtPeriodEnd: false,
            canceledAt: deps.clock.now(),
          }),
        );
      }
    }
  };
