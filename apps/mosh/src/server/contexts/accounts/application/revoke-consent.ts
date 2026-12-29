import type { Actor, Clock, IdGenerator, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import { createConsentDecision, type ConsentRecord } from '../domain/consent';
import type { ConsentKind, ConsentSource } from '../domain/vocabulary';
import { accountsErrors } from './errors';
import type { ConsentRepository } from './ports';
export type RevokeConsentCommand = {
  readonly kind: ConsentKind;
  readonly source: ConsentSource;
};
export type RevokeConsentDeps = {
  readonly uow: UnitOfWork;
  readonly consents: ConsentRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeRevokeConsent =
  (deps: RevokeConsentDeps) =>
  async (actor: Actor, command: RevokeConsentCommand, tx?: Transaction): Promise<ConsentRecord> => {
    if (actor.kind !== 'user') throw accountsErrors.actorNotUser();
    const current = await deps.consents.getCurrent(actor.userId, command.kind, tx);
    if (current?.decision === 'revoked') return current;
    const record = createConsentDecision({
      id: deps.ids.newId(),
      userId: actor.userId,
      kind: command.kind,
      decision: 'revoked',
      version: current?.version ?? null,
      providers: current?.providers ?? [],
      dataCategories: current?.dataCategories ?? [],
      source: command.source,
      decidedAt: deps.clock.now(),
    });
    const run = (t: Transaction) => deps.consents.insert(t, record);
    if (tx) await run(tx);
    else await deps.uow.run(run);
    return record;
  };
