import { describe, expect, it, vi } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { makeAccountDataContributors, makeAccountErasure } from './accounts';
const userId = 'user-1' as UserId;
describe('makeAccountDataContributors', () => {
  it('names one contributor per context with per-account data, each calling its own use case', async () => {
    const listLedger = vi.fn().mockResolvedValue({ items: [], nextCursor: null });
    const listRuns = vi.fn().mockResolvedValue({ items: [], nextCursor: null });
    const getSubscriptionSummary = vi.fn().mockResolvedValue({ hasActiveSubscription: false });
    const listPersonas = vi.fn().mockResolvedValue({ items: [], nextCursor: null });
    const listAssets = vi.fn().mockResolvedValue({ items: [], nextCursor: null });
    const getStreak = vi.fn().mockResolvedValue({ currentStreak: 0 });
    const getFeedbackGiftStatus = vi.fn().mockResolvedValue({ claimed: false });
    const listWorkflows = vi.fn().mockResolvedValue({ items: [], nextCursor: null });
    const pushTokens = { listForUser: vi.fn().mockResolvedValue([]) };
    const pushPreferences = { get: vi.fn().mockResolvedValue(null) };
    const contributors = makeAccountDataContributors({
      credits: { listLedger },
      generation: { listRuns },
      billing: { getSubscriptionSummary },
      personas: { listPersonas },
      media: { listAssets },
      rewards: { getStreak, getFeedbackGiftStatus },
      workflows: { listWorkflows },
      notifications: { pushTokens, pushPreferences } as never,
    });
    expect(contributors.map((contributor) => contributor.section)).toEqual([
      'credits',
      'generation',
      'billing',
      'personas',
      'media',
      'rewards',
      'workflows',
      'notifications',
    ]);
    for (const contributor of contributors) await contributor.collect(userId);
    expect(listLedger).toHaveBeenCalledWith({ kind: 'user', userId, isAdmin: false }, { limit: 500 });
    expect(listRuns).toHaveBeenCalledWith({ kind: 'user', userId, isAdmin: false }, { limit: 500 });
    expect(getSubscriptionSummary).toHaveBeenCalledWith({ kind: 'user', userId, isAdmin: false }, userId);
    expect(pushTokens.listForUser).toHaveBeenCalledWith(userId);
    expect(pushPreferences.get).toHaveBeenCalledWith(userId);
  });
});
describe('makeAccountErasure', () => {
  const noBlobs = {
    assets: { listBlobKeysForOwner: vi.fn().mockResolvedValue([]) },
    blobStore: { delete: vi.fn().mockResolvedValue(undefined) },
    logger: recordingLogger(),
  };
  it('retains moderation_evidence and ban_evasion_identifiers when evidence and a block were both captured', async () => {
    const deleteAuthUser = vi.fn().mockResolvedValue(undefined);
    const erasure = makeAccountErasure({
      getAccountEmail: vi.fn().mockResolvedValue('person@example.com'),
      captureEvidenceBeforeErasure: vi.fn().mockResolvedValue({ evidenceId: 'evidence-1', blockedIdentity: true }),
      deleteAuthUser,
      ...noBlobs,
    });
    const result = await erasure.erase(userId);
    expect(result).toEqual({
      retainedCategories: ['moderation_evidence', 'ban_evasion_identifiers'],
      evidenceId: 'evidence-1',
    });
    expect(deleteAuthUser).toHaveBeenCalledWith(userId);
  });
  it('retains only moderation_evidence when no identity block was warranted', async () => {
    const erasure = makeAccountErasure({
      getAccountEmail: vi.fn().mockResolvedValue('person@example.com'),
      captureEvidenceBeforeErasure: vi
        .fn()
        .mockResolvedValue({ evidenceId: 'evidence-1', blockedIdentity: false }),
      deleteAuthUser: vi.fn().mockResolvedValue(undefined),
      ...noBlobs,
    });
    await expect(erasure.erase(userId)).resolves.toEqual({
      retainedCategories: ['moderation_evidence'],
      evidenceId: 'evidence-1',
    });
  });
  it('retains nothing for an account with no enforcement history', async () => {
    const erasure = makeAccountErasure({
      getAccountEmail: vi.fn().mockResolvedValue(null),
      captureEvidenceBeforeErasure: vi.fn().mockResolvedValue(null),
      deleteAuthUser: vi.fn().mockResolvedValue(undefined),
      ...noBlobs,
    });
    await expect(erasure.erase(userId)).resolves.toEqual({ retainedCategories: [], evidenceId: null });
  });
  it('captures evidence with the account email before deleting the GoTrue user', async () => {
    const calls: string[] = [];
    const captureEvidenceBeforeErasure = vi.fn().mockImplementation(async (command: { email: string | null }) => {
      calls.push(`capture:${command.email}`);
      return null;
    });
    const deleteAuthUser = vi.fn().mockImplementation(async () => {
      calls.push('delete');
    });
    const erasure = makeAccountErasure({
      getAccountEmail: vi.fn().mockResolvedValue('person@example.com'),
      captureEvidenceBeforeErasure,
      deleteAuthUser,
      ...noBlobs,
    });
    await erasure.erase(userId);
    expect(captureEvidenceBeforeErasure).toHaveBeenCalledWith({ userId, email: 'person@example.com' });
    expect(calls).toEqual(['capture:person@example.com', 'delete']);
  });
  it('collects blob keys before the cascade and deletes each blob after it', async () => {
    const calls: string[] = [];
    const erasure = makeAccountErasure({
      getAccountEmail: vi.fn().mockResolvedValue(null),
      captureEvidenceBeforeErasure: vi.fn().mockResolvedValue(null),
      deleteAuthUser: vi.fn().mockImplementation(async () => {
        calls.push('deleteAuthUser');
      }),
      assets: {
        listBlobKeysForOwner: vi.fn().mockImplementation(async () => {
          calls.push('listBlobKeys');
          return ['assets/user-1/a.png', 'assets/user-1/a.thumb.webp'];
        }),
      },
      blobStore: {
        delete: vi.fn().mockImplementation(async (key: string) => {
          calls.push(`blob:${key}`);
        }),
      },
      logger: recordingLogger(),
    });
    await erasure.erase(userId);
    expect(calls).toEqual([
      'listBlobKeys',
      'deleteAuthUser',
      'blob:assets/user-1/a.png',
      'blob:assets/user-1/a.thumb.webp',
    ]);
  });
  it('logs and survives a failed blob delete — the account is still erased', async () => {
    const logger = recordingLogger();
    const erasure = makeAccountErasure({
      getAccountEmail: vi.fn().mockResolvedValue(null),
      captureEvidenceBeforeErasure: vi.fn().mockResolvedValue(null),
      deleteAuthUser: vi.fn().mockResolvedValue(undefined),
      assets: { listBlobKeysForOwner: vi.fn().mockResolvedValue(['assets/user-1/a.png', 'assets/user-1/b.png']) },
      blobStore: {
        delete: vi.fn().mockImplementation(async (key: string) => {
          if (key.endsWith('a.png')) throw new Error('S3 unavailable');
        }),
      },
      logger,
    });
    await expect(erasure.erase(userId)).resolves.toEqual({ retainedCategories: [], evidenceId: null });
    expect(logger.records.filter((record) => record.level === 'warn')).toHaveLength(2);
  });
});
