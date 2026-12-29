import type { Clock } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { buildEnforcementStatement } from '../domain/enforcement-statement';
import { isSuspensionActive } from '../domain/suspension';
import { moderationErrors } from './errors';
import { hashIdentity } from './identity-hash';
import type { BlockedIdentitiesRepository, SuspensionsRepository } from './ports';
export type IdentitySignals = {
  readonly email?: string | null;
  readonly fingerprint?: string | null;
};
export type AssertNotBlockedDeps = {
  readonly suspensions: SuspensionsRepository;
  readonly blockedIdentities: BlockedIdentitiesRepository;
  readonly clock: Clock;
  readonly hmacSecret: string;
};
export const makeAssertNotBlocked =
  (deps: AssertNotBlockedDeps) =>
  async (userId: UserId, signals: IdentitySignals = {}): Promise<void> => {
    const now = deps.clock.now();
    const suspension = await deps.suspensions.findActive(userId, now);
    if (suspension && isSuspensionActive(suspension, now)) {
      const permanent = suspension.kind === 'permanent';
      const statement = buildEnforcementStatement({
        kind: 'suspension',
        reason: suspension.reason,
        issuedAt: suspension.startsAt,
        permanent,
        liftsAt: suspension.endsAt,
      });
      throw moderationErrors.suspended(statement, {
        severity: suspension.kind,
        issuedAt: suspension.startsAt.toISOString(),
        permanent,
      });
    }
    const hashes = [
      ...(signals.email
        ? [{ kind: 'email' as const, hmac: hashIdentity(deps.hmacSecret, 'email', signals.email) }]
        : []),
      ...(signals.fingerprint
        ? [
            {
              kind: 'fingerprint' as const,
              hmac: hashIdentity(deps.hmacSecret, 'fingerprint', signals.fingerprint),
            },
          ]
        : []),
    ];
    if (hashes.length === 0) return;
    const block = await deps.blockedIdentities.findActive(hashes, now);
    if (!block) return;
    const statement = buildEnforcementStatement({
      kind: 'identity_block',
      reason: block.reason,
      issuedAt: block.createdAt,
      permanent: block.permanent,
    });
    throw moderationErrors.identityBlocked(statement, {
      severity: block.severity,
      issuedAt: block.createdAt.toISOString(),
      permanent: block.permanent,
    });
  };
