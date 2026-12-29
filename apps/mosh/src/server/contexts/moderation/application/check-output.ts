import type { Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import type { Violation } from '../domain/violation';
import { makeNotifyEvent, makeRecordEvent } from './record-event';
import type { ClassifierVerdict, EventsRepository, ImageClassifier, OpsNotifier } from './ports';
export type CheckOutputCommand = {
  readonly userId: UserId;
  readonly runId: RunId;
  readonly slotIndex: number;
  readonly content: {
    readonly bytes: Uint8Array;
    readonly contentType: string;
  };
};
export type CheckOutputDeps = {
  readonly uow: UnitOfWork;
  readonly events: EventsRepository;
  readonly imageClassifier: ImageClassifier;
  readonly notifier: OpsNotifier;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
const UNSPECIFIED_OUTPUT_VIOLATION: Violation = {
  category: 'high-risk-term',
  severity: 'medium',
  reason: 'The output classifier flagged this generated frame.',
  matchedTerms: [],
};
export const makeCheckOutput = (deps: CheckOutputDeps) => {
  const recordEvent = makeRecordEvent(deps);
  const notifyEvent = makeNotifyEvent(deps);
  const recordBlock = async (command: CheckOutputCommand, violation: Violation): Promise<void> => {
    const event = await deps.uow.run((tx) =>
      recordEvent(tx, {
        subjectUserId: command.userId,
        source: 'output',
        category: violation.category,
        severity: violation.severity,
        action: 'blocked',
        reason: violation.reason,
        matchedTerms: violation.matchedTerms,
        runId: command.runId,
        detail: { slotIndex: command.slotIndex },
      }),
    );
    await notifyEvent(event, {
      type: 'moderation_block',
      userId: command.userId,
      source: 'output',
      category: violation.category,
      severity: violation.severity,
      reason: violation.reason,
    });
  };
  return async (command: CheckOutputCommand): Promise<'allowed' | 'blocked'> => {
    let verdict: ClassifierVerdict;
    try {
      verdict = await deps.imageClassifier.classifyImage(
        { bytes: command.content.bytes, contentType: command.content.contentType },
        { mode: 'output' },
      );
    } catch {
      return 'blocked';
    }
    if (!verdict.flagged) return 'allowed';
    try {
      await recordBlock(command, verdict.violation ?? UNSPECIFIED_OUTPUT_VIOLATION);
    } catch {}
    return 'blocked';
  };
};
