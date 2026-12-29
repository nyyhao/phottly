import type { Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import type { Violation } from '../domain/violation';
import type { UploadPurpose } from '../domain/vocabulary';
import { moderationErrors } from './errors';
import { makeNotifyEvent, makeRecordEvent } from './record-event';
import type { EventsRepository, FaceAgeClassifier, ImageClassifier, OpsNotifier } from './ports';
export type CheckUploadCommand = {
  readonly userId: UserId;
  readonly purpose: UploadPurpose;
  readonly content: {
    readonly bytes: Uint8Array;
    readonly contentType: string;
    readonly fileName?: string;
  };
};
export type CheckUploadDeps = {
  readonly uow: UnitOfWork;
  readonly events: EventsRepository;
  readonly faceAgeClassifier?: FaceAgeClassifier;
  readonly imageClassifier: ImageClassifier;
  readonly notifier: OpsNotifier;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeCheckUpload = (deps: CheckUploadDeps) => {
  const recordEvent = makeRecordEvent(deps);
  const notifyEvent = makeNotifyEvent(deps);
  const block = async (
    command: CheckUploadCommand,
    violation: Violation,
    detail: Readonly<Record<string, unknown>> | null = null,
  ): Promise<never> => {
    const event = await deps.uow.run((tx) =>
      recordEvent(tx, {
        subjectUserId: command.userId,
        source: 'upload',
        category: violation.category,
        severity: violation.severity,
        action: 'blocked',
        reason: violation.reason,
        matchedTerms: violation.matchedTerms,
        detail,
      }),
    );
    const context = [
      `purpose ${command.purpose}`,
      ...Object.entries(detail ?? {}).map(([key, value]) => `${key} ${String(value)}`),
    ];
    await notifyEvent(event, {
      type: 'upload_block',
      userId: command.userId,
      category: violation.category,
      severity: violation.severity,
      reason: `${violation.reason} (${context.join(', ')})`,
    });
    throw moderationErrors.blocked(violation);
  };
  return async (command: CheckUploadCommand): Promise<void> => {
    const faceAge = await deps.faceAgeClassifier?.checkFaceAge(command.content);
    if (faceAge?.blocked) {
      await block(
        command,
        {
          category: 'restricted-subject',
          severity: 'critical',
          reason: 'A restricted subject was detected in this upload.',
          matchedTerms: [],
        },
        { highestMinorScore: faceAge.highestMinorScore },
      );
    }
    if (command.purpose === 'face' && faceAge && !faceAge.hasRealFace) {
      await block(command, {
        category: 'high-risk-term',
        severity: 'medium',
        reason: 'No real human face was found in this upload.',
        matchedTerms: ['no-real-face'],
      });
    }
    const verdict = await deps.imageClassifier.classifyImage(command.content, { mode: 'input' });
    if (verdict.violation) await block(command, verdict.violation);
  };
};
