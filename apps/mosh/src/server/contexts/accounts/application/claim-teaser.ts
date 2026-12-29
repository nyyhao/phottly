import type { Clock, Transaction } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import type { TeaserClaimRepository } from './ports';
export type ClaimTeaserDeps = {
  readonly teaserClaims: TeaserClaimRepository;
  readonly clock: Clock;
};
export const makeClaimTeaser =
  (deps: ClaimTeaserDeps) =>
  async (tx: Transaction, userId: UserId, runId: RunId): Promise<void> => {
    await deps.teaserClaims.claim(tx, userId, runId, deps.clock.now());
  };
