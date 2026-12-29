import type { Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { makeNotifyEvent, makeRecordEvent } from './record-event';
import type { EventsRepository, OpsNotifier } from './ports';
export type RecordProviderRefusalCommand = {
  readonly userId: UserId;
  readonly runId: RunId;
  readonly slotIndex: number;
  readonly mode: string;
  readonly model: string;
};
export type RecordProviderRefusalDeps = {
  readonly uow: UnitOfWork;
  readonly events: EventsRepository;
  readonly notifier: OpsNotifier;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
const REASON = "The model provider's safety system refused to render this output.";
export const makeRecordProviderRefusal = (deps: RecordProviderRefusalDeps) => {
  const recordEvent = makeRecordEvent(deps);
  const notifyEvent = makeNotifyEvent(deps);
  return async (command: RecordProviderRefusalCommand): Promise<void> => {
    try {
      const event = await deps.uow.run((tx) =>
        recordEvent(tx, {
          subjectUserId: command.userId,
          source: 'output',
          category: 'high-risk-term',
          severity: 'low',
          action: 'blocked',
          reason: REASON,
          matchedTerms: ['provider-refusal'],
          runId: command.runId,
          detail: { slotIndex: command.slotIndex, mode: command.mode, model: command.model },
        }),
      );
      await notifyEvent(event, {
        type: 'moderation_block',
        userId: command.userId,
        source: 'output',
        category: 'high-risk-term',
        severity: 'low',
        reason: `${REASON} (mode ${command.mode}, model ${command.model})`,
      });
    } catch {}
  };
};
