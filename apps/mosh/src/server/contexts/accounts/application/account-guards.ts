import type { Clock } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { hasCurrentAiConsent } from '@/contracts/consent';
import { isBlockedByAge } from '../domain/age';
import type { AccountGuard } from '../domain/vocabulary';
import { accountsErrors } from './errors';
import type { AgeVerificationRepository, ConsentRepository } from './ports';
export type GuardDeps = {
  readonly consents: ConsentRepository;
  readonly ageVerifications: AgeVerificationRepository;
  readonly clock: Clock;
};
export async function checkAccountGuard(deps: GuardDeps, userId: UserId, guard: AccountGuard): Promise<void> {
  if (guard === 'ai_consent') {
    const current = await deps.consents.getCurrent(userId, 'ai_data_processing');
    if (!hasCurrentAiConsent(current)) throw accountsErrors.guardRequired('ai_consent');
    return;
  }
  const verification = await deps.ageVerifications.get(userId);
  if (!verification || isBlockedByAge(verification.birthDate, deps.clock.now()))
    throw accountsErrors.guardRequired('age');
}
