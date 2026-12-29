import type { Actor, Clock, IdGenerator } from '@/server/kernel/application/ports';
import type { DeletionOutcome, RetainedCategory } from '../domain/vocabulary';
import { accountsErrors } from './errors';
import type { AccountErasure, DeletionRequestRepository } from './ports';
export type RequestAccountDeletionCommand = {
  readonly emailHmac: string;
};
export type RequestAccountDeletionResult = {
  readonly outcome: DeletionOutcome;
  readonly retainedCategories: readonly RetainedCategory[];
};
export type RequestAccountDeletionDeps = {
  readonly deletionRequests: DeletionRequestRepository;
  readonly erasure: AccountErasure;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeRequestAccountDeletion =
  (deps: RequestAccountDeletionDeps) =>
  async (actor: Actor, command: RequestAccountDeletionCommand): Promise<RequestAccountDeletionResult> => {
    if (actor.kind !== 'user') throw accountsErrors.actorNotUser();
    const userId = actor.userId;
    const id = deps.ids.newId();
    await deps.deletionRequests.insert({
      id,
      subjectUserId: userId,
      emailHmac: command.emailHmac,
      requestedAt: deps.clock.now(),
      completedAt: null,
      outcome: 'pending',
      retainedCategories: [],
      evidenceId: null,
      notes: null,
    });
    try {
      const result = await deps.erasure.erase(userId);
      const outcome: DeletionOutcome = result.retainedCategories.length > 0 ? 'erased_with_retention' : 'erased';
      await deps.deletionRequests.complete(id, {
        outcome,
        retainedCategories: result.retainedCategories,
        evidenceId: result.evidenceId,
        completedAt: deps.clock.now(),
        notes: null,
      });
      return { outcome, retainedCategories: result.retainedCategories };
    } catch (error) {
      await deps.deletionRequests.complete(id, {
        outcome: 'failed',
        retainedCategories: [],
        evidenceId: null,
        completedAt: deps.clock.now(),
        notes: error instanceof Error ? error.message : 'Erasure failed.',
      });
      throw error;
    }
  };
