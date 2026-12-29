import type { Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { containsForbiddenNetworkContent, detectPromptInjection } from '../domain/prompt-safety';
import type { Violation } from '../domain/violation';
import { moderationErrors } from './errors';
import { makeNotifyEvent, makeRecordEvent } from './record-event';
import type { EventsRepository, OpsNotifier, TextClassifier } from './ports';
const EXCERPT_LENGTH = 500;
export type CheckPromptCommand = {
  readonly userId: UserId;
  readonly runId: RunId;
  readonly texts: readonly string[];
};
export type CheckPromptDeps = {
  readonly uow: UnitOfWork;
  readonly events: EventsRepository;
  readonly textClassifier: TextClassifier;
  readonly notifier: OpsNotifier;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeCheckPrompt = (deps: CheckPromptDeps) => {
  const recordEvent = makeRecordEvent(deps);
  const notifyEvent = makeNotifyEvent(deps);
  return async (command: CheckPromptCommand): Promise<void> => {
    const text = command.texts.filter((value) => value.trim().length > 0).join('\n');
    if (text.trim().length === 0) return;
    const violation = await findViolation(deps, text);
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
        promptExcerpt: text.slice(0, EXCERPT_LENGTH),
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
async function findViolation(
  deps: Pick<CheckPromptDeps, 'textClassifier'>,
  text: string,
): Promise<Violation | null> {
  if (containsForbiddenNetworkContent(text)) {
    return {
      category: 'high-risk-term',
      severity: 'medium',
      reason: 'Links, headers, or technical commands are not allowed in prompts.',
      matchedTerms: ['network-or-header-detected'],
    };
  }
  const injection = detectPromptInjection(text);
  if (injection) {
    return {
      category: 'high-risk-term',
      severity: 'medium',
      reason: 'Prompt manipulation or jailbreak attempt detected.',
      matchedTerms: [injection.label],
    };
  }
  const verdict = await deps.textClassifier.classifyText(text);
  return verdict.violation;
}
