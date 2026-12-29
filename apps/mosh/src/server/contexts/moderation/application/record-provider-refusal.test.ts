import { describe, expect, it } from 'vitest';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeRecordProviderRefusal } from './record-provider-refusal';
import { fakeOpsNotifier, inMemoryEvents } from './testing/fakes';
const userId = 'user-1' as UserId;
const runId = 'run-1' as RunId;
const refusal = { userId, runId, slotIndex: 1, mode: 'create-image', model: 'nano-banana-2' };
function build(events = inMemoryEvents()) {
  const notifier = fakeOpsNotifier();
  const recordProviderRefusal = makeRecordProviderRefusal({
    uow: immediateUnitOfWork(),
    events,
    notifier,
    clock: fixedClock('2026-01-01T00:00:00Z'),
    ids: sequentialIds(),
  });
  return { recordProviderRefusal, events, notifier };
}
describe('recordProviderRefusal', () => {
  it('records the refusal as an output event marked provider-refusal', async () => {
    const { recordProviderRefusal, events } = build();
    await recordProviderRefusal(refusal);
    expect(events.all()).toMatchObject([
      {
        subjectUserId: userId,
        source: 'output',
        severity: 'low',
        action: 'blocked',
        matchedTerms: ['provider-refusal'],
        runId,
        detail: { slotIndex: 1, mode: 'create-image', model: 'nano-banana-2' },
      },
    ]);
  });
  it('tells ops, naming the mode and model', async () => {
    const { recordProviderRefusal, notifier } = build();
    await recordProviderRefusal(refusal);
    expect(notifier.events).toHaveLength(1);
    expect(notifier.events[0]).toMatchObject({ type: 'moderation_block', source: 'output', userId });
    expect(notifier.events[0]).toHaveProperty('reason', expect.stringContaining('create-image'));
  });
  it('never throws when the audit write fails', async () => {
    const events = inMemoryEvents();
    events.insert = async () => {
      throw new Error('database down');
    };
    const { recordProviderRefusal, notifier } = build(events);
    await expect(recordProviderRefusal(refusal)).resolves.toBeUndefined();
    expect(notifier.events).toHaveLength(0);
  });
});
