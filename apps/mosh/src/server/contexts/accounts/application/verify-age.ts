import type { Actor, Clock, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import { ATTESTATION_ALLOWED, parseBirthDate } from '../domain/age';
import { birthDateAlreadySet, invalidBirthDate } from '../domain/errors';
import { accountsErrors } from './errors';
import type { AgeVerificationRecord, AgeVerificationRepository } from './ports';
export type VerifyAgeCommand =
  | {
      readonly birthDate: string;
    }
  | {
      readonly attest: true;
    };
export type VerifyAgeDeps = {
  readonly uow: UnitOfWork;
  readonly ageVerifications: AgeVerificationRepository;
  readonly clock: Clock;
};
export const makeVerifyAge =
  (deps: VerifyAgeDeps) =>
  async (actor: Actor, command: VerifyAgeCommand, tx?: Transaction): Promise<AgeVerificationRecord> => {
    if (actor.kind !== 'user') throw accountsErrors.actorNotUser();
    const userId = actor.userId;
    const existing = await deps.ageVerifications.get(userId, tx);
    if (existing?.birthDate) {
      if ('birthDate' in command && command.birthDate !== existing.birthDate) throw birthDateAlreadySet();
      return existing;
    }
    let record: AgeVerificationRecord;
    if ('birthDate' in command) {
      const birthDate = parseBirthDate(command.birthDate);
      if (!birthDate) throw invalidBirthDate('This is not a valid birth date.', command.birthDate);
      record = { userId, birthDate, method: 'birth_date', verifiedAt: deps.clock.now() };
    } else {
      if (existing) return existing;
      if (!ATTESTATION_ALLOWED) throw invalidBirthDate('A birth date is required.', null);
      record = { userId, birthDate: null, method: 'attestation', verifiedAt: deps.clock.now() };
    }
    const run = (t: Transaction) => deps.ageVerifications.upsert(t, record);
    if (tx) await run(tx);
    else await deps.uow.run(run);
    return record;
  };
