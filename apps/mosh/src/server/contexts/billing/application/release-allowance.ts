import type { Clock, Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { currentAllowancePeriodStart } from '../domain/models/allowance-period';
import type { Allowance } from '../domain/vocabulary';
import type { AllowanceUsageRepository } from './ports';
export type ReleaseAllowanceDeps = {
  readonly allowanceUsage: AllowanceUsageRepository;
  readonly clock: Clock;
};
export const makeReleaseAllowance =
  (deps: ReleaseAllowanceDeps) =>
  async (tx: Transaction, userId: UserId, allowance: Allowance): Promise<void> => {
    await deps.allowanceUsage.release(tx, userId, allowance, currentAllowancePeriodStart(deps.clock.now()));
  };
