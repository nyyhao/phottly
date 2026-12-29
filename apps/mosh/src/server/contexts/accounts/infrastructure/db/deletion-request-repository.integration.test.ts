import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { connectTestDatabase } from '@/server/kernel/testing/integration/database';
import { createDeletionRequestRepository, findDeletionRequest } from './deletion-request-repository';
const { db, close } = connectTestDatabase();
const repository = createDeletionRequestRepository(db);
afterAll(async () => {
  await close();
});
describe('DeletionRequestRepository', () => {
  it('records a pending request and reads it back', async () => {
    const id = randomUUID();
    const subjectUserId = randomUUID() as UserId;
    const requestedAt = new Date('2026-09-16T12:00:00Z');
    await repository.insert({
      id,
      subjectUserId,
      emailHmac: 'hmac-1',
      requestedAt,
      completedAt: null,
      outcome: 'pending',
      retainedCategories: [],
      evidenceId: null,
      notes: null,
    });
    await expect(findDeletionRequest(db, id)).resolves.toEqual({
      id,
      subjectUserId,
      emailHmac: 'hmac-1',
      requestedAt,
      completedAt: null,
      outcome: 'pending',
      retainedCategories: [],
      evidenceId: null,
      notes: null,
    });
  });
  it('completes a request with its outcome and retained categories', async () => {
    const id = randomUUID();
    const evidenceId = randomUUID();
    await repository.insert({
      id,
      subjectUserId: randomUUID() as UserId,
      emailHmac: 'hmac-2',
      requestedAt: new Date('2026-09-16T12:00:00Z'),
      completedAt: null,
      outcome: 'pending',
      retainedCategories: [],
      evidenceId: null,
      notes: null,
    });
    const completedAt = new Date('2026-09-16T12:05:00Z');
    await repository.complete(id, {
      outcome: 'erased_with_retention',
      retainedCategories: ['moderation_evidence', 'suspension_record'],
      evidenceId,
      completedAt,
      notes: null,
    });
    await expect(findDeletionRequest(db, id)).resolves.toMatchObject({
      outcome: 'erased_with_retention',
      retainedCategories: ['moderation_evidence', 'suspension_record'],
      evidenceId,
      completedAt,
    });
  });
  it('records a failed erasure with its note', async () => {
    const id = randomUUID();
    await repository.insert({
      id,
      subjectUserId: randomUUID() as UserId,
      emailHmac: 'hmac-3',
      requestedAt: new Date(),
      completedAt: null,
      outcome: 'pending',
      retainedCategories: [],
      evidenceId: null,
      notes: null,
    });
    await repository.complete(id, {
      outcome: 'failed',
      retainedCategories: [],
      evidenceId: null,
      completedAt: new Date(),
      notes: 'a downstream context refused',
    });
    await expect(findDeletionRequest(db, id)).resolves.toMatchObject({
      outcome: 'failed',
      notes: 'a downstream context refused',
    });
  });
});
