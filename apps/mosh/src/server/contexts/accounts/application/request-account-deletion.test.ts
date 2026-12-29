import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeRequestAccountDeletion } from './request-account-deletion';
import { fakeErasure, inMemoryDeletionRequests } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const clock = fixedClock('2026-09-16T12:00:00Z');
const command = { emailHmac: 'hmac-of-owner-email' };
describe('requestAccountDeletion', () => {
  it('records a clean erasure as `erased`', async () => {
    const deletionRequests = inMemoryDeletionRequests();
    const requestAccountDeletion = makeRequestAccountDeletion({
      deletionRequests,
      erasure: fakeErasure(),
      clock,
      ids: sequentialIds(),
    });
    const result = await requestAccountDeletion(ownerActor, command);
    expect(result).toEqual({ outcome: 'erased', retainedCategories: [] });
    const [record] = deletionRequests.all();
    expect(record).toMatchObject({
      subjectUserId: owner,
      emailHmac: command.emailHmac,
      outcome: 'erased',
      completedAt: clock.now(),
    });
  });
  it('records `erased_with_retention` and the evidence id when the erasure retains something', async () => {
    const deletionRequests = inMemoryDeletionRequests();
    const erasure = fakeErasure({
      retainedCategories: ['moderation_evidence', 'suspension_record'],
      evidenceId: 'ev-1',
    });
    const requestAccountDeletion = makeRequestAccountDeletion({
      deletionRequests,
      erasure,
      clock,
      ids: sequentialIds(),
    });
    const result = await requestAccountDeletion(ownerActor, command);
    expect(result).toEqual({
      outcome: 'erased_with_retention',
      retainedCategories: ['moderation_evidence', 'suspension_record'],
    });
    const [record] = deletionRequests.all();
    expect(record).toMatchObject({ outcome: 'erased_with_retention', evidenceId: 'ev-1' });
  });
  it('records `failed` with a note and rethrows when the erasure port throws', async () => {
    const deletionRequests = inMemoryDeletionRequests();
    const erasure = {
      erase: async () => {
        throw new Error('a downstream context refused');
      },
    };
    const requestAccountDeletion = makeRequestAccountDeletion({
      deletionRequests,
      erasure,
      clock,
      ids: sequentialIds(),
    });
    await expect(requestAccountDeletion(ownerActor, command)).rejects.toThrow('a downstream context refused');
    const [record] = deletionRequests.all();
    expect(record).toMatchObject({
      outcome: 'failed',
      notes: 'a downstream context refused',
      retainedCategories: [],
    });
  });
  it('opens the request before running the erasure, so a request always exists even if erasure never starts', async () => {
    const deletionRequests = inMemoryDeletionRequests();
    const erasure = {
      erase: async () => {
        throw new Error('boom');
      },
    };
    const requestAccountDeletion = makeRequestAccountDeletion({
      deletionRequests,
      erasure,
      clock,
      ids: sequentialIds(),
    });
    await expect(requestAccountDeletion(ownerActor, command)).rejects.toThrow();
    expect(deletionRequests.all()).toHaveLength(1);
  });
  it('refuses a system actor', async () => {
    const requestAccountDeletion = makeRequestAccountDeletion({
      deletionRequests: inMemoryDeletionRequests(),
      erasure: fakeErasure(),
      clock,
      ids: sequentialIds(),
    });
    await expect(requestAccountDeletion({ kind: 'system', name: 'worker' }, command)).rejects.toMatchObject({
      code: 'accounts.actor_not_user',
    });
  });
});
