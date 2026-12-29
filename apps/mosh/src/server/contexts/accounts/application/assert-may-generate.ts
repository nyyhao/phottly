import type { UserId } from '@/server/kernel/domain/brand';
import type { AccountGuard } from '../domain/vocabulary';
import { checkAccountGuard, type GuardDeps } from './account-guards';
export type AssertMayGenerateDeps = GuardDeps;
export const makeAssertMayGenerate =
  (deps: AssertMayGenerateDeps) =>
  async (userId: UserId, guards: readonly AccountGuard[]): Promise<void> => {
    for (const guard of guards) {
      await checkAccountGuard(deps, userId, guard);
    }
  };
