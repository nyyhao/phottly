import type { Page } from '@/server/kernel/application/cursor';
import type { Transaction } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import type { ConsentRecord } from '../../domain/consent';
import type { Preferences } from '../../domain/preferences';
import type { Audience, ConsentKind } from '../../domain/vocabulary';
import { accountsErrors } from '../errors';
import type {
  AccountDataContributor,
  AccountErasure,
  AccountErasureResult,
  AgeVerificationRecord,
  AgeVerificationRepository,
  ConsentRepository,
  DeletionRequestRecord,
  DeletionRequestRepository,
  PreferencesRecord,
  PreferencesRepository,
  ProfileRecord,
  ProfileRepository,
  TeaserClaimRecord,
  TeaserClaimRepository,
} from '../ports';
import { birthDateAlreadySet } from '../../domain/errors';
export function inMemoryProfiles(): ProfileRepository & {
  all(): readonly ProfileRecord[];
} {
  const rows = new Map<UserId, ProfileRecord>();
  return {
    all: () => [...rows.values()],
    ensure: async (_tx: Transaction, userId: UserId) => {
      if (!rows.has(userId)) {
        const now = new Date();
        rows.set(userId, {
          userId,
          audience: 'unset',
          audienceSetAt: null,
          onboardedAt: null,
          createdAt: now,
          updatedAt: now,
        });
      }
    },
    get: async (userId: UserId) => rows.get(userId) ?? null,
    setAudience: async (_tx: Transaction, userId: UserId, audience: Audience, setAt: Date) => {
      const existing = rows.get(userId);
      const now = new Date();
      rows.set(userId, {
        userId,
        audience,
        audienceSetAt: setAt,
        onboardedAt: existing?.onboardedAt ?? null,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      });
    },
    setOnboardedAt: async (_tx: Transaction, userId: UserId, onboardedAt: Date) => {
      const existing = rows.get(userId);
      const now = new Date();
      rows.set(userId, {
        userId,
        audience: existing?.audience ?? 'unset',
        audienceSetAt: existing?.audienceSetAt ?? null,
        onboardedAt,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      });
    },
    list: async (filter): Promise<Page<ProfileRecord>> => {
      const sorted = [...rows.values()].sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (a.userId < b.userId ? 1 : -1),
      );
      const after =
        filter.cursor === undefined
          ? undefined
          : (JSON.parse(Buffer.from(filter.cursor, 'base64url').toString()) as {
              id: string;
            });
      const startIndex = after ? sorted.findIndex((row) => row.userId === after.id) + 1 : 0;
      const page = sorted.slice(startIndex, startIndex + filter.limit);
      const hasMore = startIndex + filter.limit < sorted.length;
      const last = page.at(-1);
      return {
        items: page,
        nextCursor:
          hasMore && last ? Buffer.from(JSON.stringify({ id: last.userId })).toString('base64url') : null,
      };
    },
    count: async () => rows.size,
  };
}
export function inMemoryConsents(): ConsentRepository & {
  all(): readonly ConsentRecord[];
} {
  const rows: ConsentRecord[] = [];
  return {
    all: () => rows,
    insert: async (_tx: Transaction, record: ConsentRecord) => {
      rows.push(record);
    },
    getCurrent: async (userId: UserId, kind: ConsentKind) => {
      const matching = rows.filter((row) => row.userId === userId && row.kind === kind);
      if (matching.length === 0) return null;
      return matching.reduce((latest, row) => (row.decidedAt > latest.decidedAt ? row : latest));
    },
    listHistory: async (userId: UserId) =>
      rows.filter((row) => row.userId === userId).sort((a, b) => b.decidedAt.getTime() - a.decidedAt.getTime()),
  };
}
export function inMemoryAgeVerifications(): AgeVerificationRepository {
  const rows = new Map<UserId, AgeVerificationRecord>();
  return {
    get: async (userId: UserId) => rows.get(userId) ?? null,
    upsert: async (_tx: Transaction, record: AgeVerificationRecord) => {
      const existing = rows.get(record.userId);
      if (existing?.birthDate && existing.birthDate !== record.birthDate) throw birthDateAlreadySet();
      rows.set(record.userId, record);
    },
  };
}
export function inMemoryPreferences(): PreferencesRepository {
  const rows = new Map<UserId, PreferencesRecord>();
  return {
    get: async (userId: UserId) => rows.get(userId) ?? null,
    upsert: async (_tx: Transaction, userId: UserId, preferences: Preferences) => {
      rows.set(userId, { ...preferences, userId, updatedAt: new Date() });
    },
  };
}
export function inMemoryTeaserClaims(): TeaserClaimRepository {
  const rows = new Map<UserId, TeaserClaimRecord>();
  return {
    get: async (userId: UserId) => rows.get(userId) ?? null,
    claim: async (_tx: Transaction, userId: UserId, runId: RunId, claimedAt: Date) => {
      if (rows.has(userId)) throw accountsErrors.teaserUsed();
      rows.set(userId, { userId, claimedAt, runId });
    },
    release: async (_tx: Transaction, userId: UserId, runId: RunId) => {
      const existing = rows.get(userId);
      if (existing?.runId === runId) rows.delete(userId);
    },
  };
}
export function inMemoryDeletionRequests(): DeletionRequestRepository & {
  all(): readonly DeletionRequestRecord[];
} {
  const rows = new Map<string, DeletionRequestRecord>();
  return {
    all: () => [...rows.values()],
    insert: async (record: DeletionRequestRecord) => {
      rows.set(record.id, record);
    },
    complete: async (id, patch) => {
      const existing = rows.get(id);
      if (!existing)
        throw new AppError(
          'not_found',
          'accounts.deletion_request_not_found',
          'This deletion request could not be found.',
        );
      rows.set(id, { ...existing, ...patch });
    },
  };
}
export function fakeErasure(
  result: AccountErasureResult = { retainedCategories: [], evidenceId: null },
): AccountErasure & {
  calls: UserId[];
} {
  const calls: UserId[] = [];
  return {
    calls,
    erase: async (userId: UserId) => {
      calls.push(userId);
      return result;
    },
  };
}
export function fakeContributor(section: string, data: unknown): AccountDataContributor {
  return { section, collect: async () => data };
}
