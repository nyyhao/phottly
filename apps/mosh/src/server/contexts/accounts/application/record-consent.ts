import type { Actor, Clock, IdGenerator, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import { createConsentDecision, type ConsentRecord } from '../domain/consent';
import type { ConsentKind, ConsentSource } from '../domain/vocabulary';
import { accountsErrors } from './errors';
import type { ConsentRepository } from './ports';
export type RecordConsentCommand = {
  readonly kind: ConsentKind;
  readonly version: string | null;
  readonly providers: readonly string[];
  readonly dataCategories: readonly string[];
  readonly source: ConsentSource;
};
export type RecordConsentDeps = {
  readonly uow: UnitOfWork;
  readonly consents: ConsentRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeRecordConsent =
  (deps: RecordConsentDeps) =>
  async (actor: Actor, command: RecordConsentCommand, tx?: Transaction): Promise<ConsentRecord> => {
    if (actor.kind !== 'user') throw accountsErrors.actorNotUser();
    const record = createConsentDecision({
      id: deps.ids.newId(),
      userId: actor.userId,
      kind: command.kind,
      decision: 'granted',
      version: command.version,
      providers: command.providers,
      dataCategories: command.dataCategories,
      source: command.source,
      decidedAt: deps.clock.now(),
    });
    const run = (t: Transaction) => deps.consents.insert(t, record);
    if (tx) await run(tx);
    else await deps.uow.run(run);
    return record;
  };
