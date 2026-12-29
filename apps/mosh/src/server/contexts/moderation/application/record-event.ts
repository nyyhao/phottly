import type { Clock, IdGenerator, Transaction, UnitOfWork } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import type {
  ModerationAction,
  ModerationCategory,
  ModerationSeverity,
  ModerationSource,
} from '../domain/vocabulary';
import type { EventsRepository, ModerationEvent, OpsEvent, OpsNotifier } from './ports';
export type RecordEventInput = {
  readonly subjectUserId: UserId | null;
  readonly source: ModerationSource;
  readonly category: ModerationCategory;
  readonly severity: ModerationSeverity;
  readonly action: ModerationAction;
  readonly reason: string;
  readonly matchedTerms?: readonly string[] | null;
  readonly promptExcerpt?: string | null;
  readonly runId?: RunId | null;
  readonly detail?: Readonly<Record<string, unknown>> | null;
};
export type RecordEventDeps = {
  readonly events: EventsRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeRecordEvent =
  (deps: RecordEventDeps) =>
  async (tx: Transaction, input: RecordEventInput): Promise<ModerationEvent> => {
    const event: ModerationEvent = {
      id: deps.ids.newId(),
      subjectUserId: input.subjectUserId,
      source: input.source,
      category: input.category,
      severity: input.severity,
      action: input.action,
      reason: input.reason,
      matchedTerms: input.matchedTerms ?? null,
      promptExcerpt: input.promptExcerpt ?? null,
      runId: input.runId ?? null,
      detail: input.detail ?? null,
      notifiedAt: null,
      createdAt: deps.clock.now(),
    };
    await deps.events.insert(tx, event);
    return event;
  };
export type NotifyEventDeps = {
  readonly uow: UnitOfWork;
  readonly events: EventsRepository;
  readonly notifier: OpsNotifier;
  readonly clock: Clock;
};
export const makeNotifyEvent =
  (deps: NotifyEventDeps) =>
  async (event: ModerationEvent, opsEvent: OpsEvent): Promise<void> => {
    try {
      await deps.notifier.notifyOps(opsEvent);
      await deps.uow.run((tx) => deps.events.markNotified(tx, event.id, deps.clock.now()));
    } catch {}
  };
