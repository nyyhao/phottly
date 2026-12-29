import type { Clock, UnitOfWork } from '@/server/kernel/application/ports';
import type { BlockedIdentitiesRepository, EvidenceRepository } from './ports';
export type PurgeExpiredHoldsResult = {
  readonly purgedEvidence: number;
  readonly liftedBlocks: number;
};
export type PurgeExpiredHoldsDeps = {
  readonly uow: UnitOfWork;
  readonly evidence: EvidenceRepository;
  readonly blockedIdentities: BlockedIdentitiesRepository;
  readonly clock: Clock;
};
const RELEASED_RETENTION_DAYS = 30;
export const makePurgeExpiredHolds =
  (deps: PurgeExpiredHoldsDeps) => async (): Promise<PurgeExpiredHoldsResult> => {
    const now = deps.clock.now();
    return deps.uow.run(async (tx) => {
      const purgedEvidence = await deps.evidence.purgeExpired(tx, now, RELEASED_RETENTION_DAYS);
      const liftedBlocks = await deps.blockedIdentities.liftExpired(tx, now);
      return { purgedEvidence, liftedBlocks };
    });
  };
