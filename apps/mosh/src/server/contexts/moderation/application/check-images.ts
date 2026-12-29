import type { Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { mostSevere } from '../domain/violation';
import { moderationErrors } from './errors';
import { makeNotifyEvent, makeRecordEvent } from './record-event';
import type { EventsRepository, ImageClassifier, OpsNotifier } from './ports';
export type CheckImagesCommand = {
  readonly userId: UserId;
  readonly runId: RunId;
  readonly imageUrls: readonly string[];
};
export type CheckImagesDeps = {
  readonly uow: UnitOfWork;
  readonly events: EventsRepository;
  readonly imageClassifier: ImageClassifier;
  readonly notifier: OpsNotifier;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeCheckImages = (deps: CheckImagesDeps) => {
  const recordEvent = makeRecordEvent(deps);
  const notifyEvent = makeNotifyEvent(deps);
  return async (command: CheckImagesCommand): Promise<void> => {
    if (command.imageUrls.length === 0) return;
    const verdicts = await Promise.all(
      command.imageUrls.map((url) => deps.imageClassifier.classifyImage({ url }, { mode: 'input' })),
    );
    const violation = mostSevere(verdicts.flatMap((verdict) => (verdict.violation ? [verdict.violation] : [])));
    if (violation === null) return;
    const event = await deps.uow.run((tx) =>
      recordEvent(tx, {
        subjectUserId: command.userId,
        source: 'prompt',
        category: violation.category,
        severity: violation.severity,
        action: 'blocked',
        reason: violation.reason,
        matchedTerms: violation.matchedTerms,
        runId: command.runId,
      }),
    );
    await notifyEvent(event, {
      type: 'moderation_block',
      userId: command.userId,
      source: 'prompt',
      category: violation.category,
      severity: violation.severity,
      reason: violation.reason,
    });
    throw moderationErrors.blocked(violation);
  };
};
