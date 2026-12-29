import type { Transaction } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import type { TeaserClaimRepository } from './ports';
export type ReleaseTeaserDeps = {
  readonly teaserClaims: TeaserClaimRepository;
};
export const makeReleaseTeaser =
  (deps: ReleaseTeaserDeps) =>
  async (tx: Transaction, userId: UserId, runId: RunId): Promise<void> => {
    await deps.teaserClaims.release(tx, userId, runId);
  };
