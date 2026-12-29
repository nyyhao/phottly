import { describe, expect, it } from 'vitest';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeCheckOutput, type CheckOutputDeps } from './check-output';
import { fakeImageClassifier, fakeOpsNotifier, inMemoryEvents, unavailableImageClassifier } from './testing/fakes';
const userId = 'user-1' as UserId;
const runId = 'run-1' as RunId;
const content = { bytes: new Uint8Array([1, 2, 3]), contentType: 'image/png' };
const flagged = {
  flagged: true,
  violation: { category: 'host-policy' as const, severity: 'medium' as const, reason: 'x', matchedTerms: [] },
};
function build(overrides: Partial<Omit<CheckOutputDeps, 'notifier'>> = {}) {
  const events = inMemoryEvents();
  const notifier = fakeOpsNotifier();
  const deps: CheckOutputDeps = {
    uow: immediateUnitOfWork(),
    events,
    imageClassifier: fakeImageClassifier(),
    notifier,
    clock: fixedClock('2026-01-01T00:00:00Z'),
    ids: sequentialIds(),
    ...overrides,
  };
  return { checkOutput: makeCheckOutput(deps), events, notifier };
}
describe('checkOutput', () => {
  it('allows an unflagged frame and records nothing', async () => {
    const { checkOutput, events, notifier } = build();
    await expect(checkOutput({ userId, runId, slotIndex: 0, content })).resolves.toBe('allowed');
    expect(events.all()).toHaveLength(0);
    expect(notifier.events).toHaveLength(0);
  });
  it('blocks a flagged frame without throwing, records it and tells ops', async () => {
    const { checkOutput, events, notifier } = build({ imageClassifier: fakeImageClassifier({ output: flagged }) });
    await expect(checkOutput({ userId, runId, slotIndex: 2, content })).resolves.toBe('blocked');
    expect(events.all()).toMatchObject([
      {
        subjectUserId: userId,
        source: 'output',
        category: 'host-policy',
        action: 'blocked',
        runId,
        detail: { slotIndex: 2 },
      },
    ]);
    expect(notifier.events).toMatchObject([
      { type: 'moderation_block', source: 'output', category: 'host-policy' },
    ]);
  });
  it('still blocks when the audit write fails', async () => {
    const events = inMemoryEvents();
    events.insert = async () => {
      throw new Error('database down');
    };
    const { checkOutput } = build({ events, imageClassifier: fakeImageClassifier({ output: flagged }) });
    await expect(checkOutput({ userId, runId, slotIndex: 0, content })).resolves.toBe('blocked');
  });
  it('checks with mode output, not input', async () => {
    const classifier = fakeImageClassifier();
    const { checkOutput } = build({ imageClassifier: classifier });
    await checkOutput({ userId, runId, slotIndex: 0, content });
    expect(classifier.calls[0]?.mode).toBe('output');
  });
  it('fails closed per frame: a classifier error blocks without throwing, and is not recorded', async () => {
    const { checkOutput, events } = build({ imageClassifier: unavailableImageClassifier() });
    await expect(checkOutput({ userId, runId, slotIndex: 0, content })).resolves.toBe('blocked');
    expect(events.all()).toHaveLength(0);
  });
});
