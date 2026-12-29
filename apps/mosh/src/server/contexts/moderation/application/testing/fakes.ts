import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { isBlockActive, type BlockedIdentity } from '../../domain/blocked-identity';
import type { Evidence } from '../../domain/evidence';
import type { RemovalRequest } from '../../domain/removal-request';
import { sameReportTarget, type Report, type ReportTarget } from '../../domain/report';
import { isSuspensionActive, type Suspension } from '../../domain/suspension';
import type {
  BlockedIdentitiesRepository,
  ClassifiableImage,
  ClassifierVerdict,
  CreditsRefunds,
  EventsRepository,
  EvidenceRepository,
  FaceAgeClassifier,
  FaceAgeVerdict,
  HumanVerification,
  IdentityBans,
  ImageCheckMode,
  ImageClassifier,
  ModerationEvent,
  OpsEvent,
  OpsNotifier,
  RemovalRequestsRepository,
  ReportResolution,
  ReportsRepository,
  SuspensionsRepository,
  TextClassifier,
} from '../ports';
export function inMemoryEvents(): EventsRepository & {
  all(): readonly ModerationEvent[];
} {
  const rows: ModerationEvent[] = [];
  return {
    all: () => rows,
    insert: async (_tx: Transaction, event) => {
      rows.push(event);
    },
    markNotified: async (_tx: Transaction, id, notifiedAt) => {
      const index = rows.findIndex((row) => row.id === id);
      if (index >= 0) rows[index] = { ...rows[index]!, notifiedAt };
    },
    recentForSubject: async (subjectUserId, limit) =>
      rows
        .filter((row) => row.subjectUserId === subjectUserId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, limit),
  };
}
export function inMemorySuspensions(): SuspensionsRepository & {
  all(): readonly Suspension[];
} {
  const rows: Suspension[] = [];
  return {
    all: () => rows,
    insert: async (_tx: Transaction, suspension) => {
      rows.push(suspension);
    },
    historyForUser: async (userId) =>
      rows.filter((row) => row.userId === userId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    findActive: async (userId, now) =>
      rows.find((row) => row.userId === userId && isSuspensionActive(row, now)) ?? null,
    liftActive: async (_tx: Transaction, userId, liftedAt, liftedBy) => {
      let changed = 0;
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i]!;
        if (row.userId === userId && row.liftedAt === null) {
          rows[i] = { ...row, liftedAt, liftedBy };
          changed += 1;
        }
      }
      return changed;
    },
  };
}
export function inMemoryBlockedIdentities(): BlockedIdentitiesRepository & {
  all(): readonly BlockedIdentity[];
} {
  const rows: BlockedIdentity[] = [];
  return {
    all: () => rows,
    upsert: async (_tx: Transaction, block) => {
      const index = rows.findIndex((row) => row.kind === block.kind && row.identityHmac === block.identityHmac);
      if (index >= 0) rows[index] = block;
      else rows.push(block);
    },
    findActive: async (hashes, now) => {
      const ordered = [...hashes].sort((a) => (a.kind === 'email' ? -1 : 1));
      for (const candidate of ordered) {
        const row = rows.find((entry) => entry.kind === candidate.kind && entry.identityHmac === candidate.hmac);
        if (row && isBlockActive(row, now)) return row;
      }
      return null;
    },
    liftExpired: async (_tx: Transaction, now) => {
      let changed = 0;
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i]!;
        if (!row.permanent && row.liftedAt === null && row.expiresAt !== null && row.expiresAt <= now) {
          rows[i] = { ...row, liftedAt: now };
          changed += 1;
        }
      }
      return changed;
    },
  };
}
export function inMemoryEvidence(): EvidenceRepository & {
  all(): readonly Evidence[];
} {
  const rows: Evidence[] = [];
  return {
    all: () => rows,
    insert: async (_tx: Transaction, evidence) => {
      rows.push(evidence);
    },
    purgeExpired: async (_tx: Transaction, now, releasedRetentionDays) => {
      const before = rows.length;
      const releasedCutoff = new Date(now.getTime() - releasedRetentionDays * 86400000);
      for (let i = rows.length - 1; i >= 0; i -= 1) {
        const row = rows[i]!;
        const expired = row.holdExpiresAt <= now;
        const longReleased = row.releasedAt !== null && row.releasedAt <= releasedCutoff;
        if (expired || longReleased) rows.splice(i, 1);
      }
      return before - rows.length;
    },
  };
}
export function inMemoryReports(): ReportsRepository & {
  all(): readonly Report[];
} {
  const rows: Report[] = [];
  return {
    all: () => rows,
    insert: async (_tx: Transaction, report) => {
      rows.push(report);
      return report;
    },
    findById: async (id) => rows.find((row) => row.id === id) ?? null,
    findByReporterAndTarget: async (reporterUserId, target: ReportTarget) =>
      rows.find((row) => row.reporterUserId === reporterUserId && sameReportTarget(row.target, target)) ?? null,
    claim: async (_tx: Transaction, id, resolution: ReportResolution) => {
      const index = rows.findIndex((row) => row.id === id && row.status === 'pending');
      if (index < 0) return null;
      const updated: Report = {
        ...rows[index]!,
        status: resolution.status,
        refundCredits: resolution.refundCredits,
        resolutionNote: resolution.resolutionNote,
        resolvedBy: resolution.resolvedBy,
        resolvedAt: resolution.resolvedAt,
      };
      rows[index] = updated;
      return updated;
    },
    revertClaim: async (_tx: Transaction, id) => {
      const index = rows.findIndex((row) => row.id === id);
      if (index >= 0) {
        rows[index] = {
          ...rows[index]!,
          status: 'pending',
          refundCredits: null,
          resolutionNote: null,
          resolvedBy: null,
          resolvedAt: null,
        };
      }
    },
    setRefundEntry: async (_tx: Transaction, id, refundEntryId) => {
      const index = rows.findIndex((row) => row.id === id);
      if (index >= 0) rows[index] = { ...rows[index]!, refundEntryId };
    },
    listByStatus: async (filter) => {
      const matching = rows
        .filter((row) => filter.status === undefined || row.status === filter.status)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      return { items: matching.slice(0, filter.limit), nextCursor: null };
    },
  };
}
export function fakeTextClassifier(
  verdict: ClassifierVerdict = { flagged: false, violation: null },
): TextClassifier {
  return { classifyText: async () => verdict };
}
export function unavailableTextClassifier(): TextClassifier {
  return {
    classifyText: async () => {
      throw new Error('classifier unreachable');
    },
  };
}
export function fakeImageClassifier(
  byMode: Partial<Record<ImageCheckMode, ClassifierVerdict>> = {},
): ImageClassifier & {
  calls: Array<{
    image: ClassifiableImage;
    mode: ImageCheckMode;
  }>;
} {
  const calls: Array<{
    image: ClassifiableImage;
    mode: ImageCheckMode;
  }> = [];
  return {
    calls,
    classifyImage: async (image, options) => {
      calls.push({ image, mode: options.mode });
      return byMode[options.mode] ?? { flagged: false, violation: null };
    },
  };
}
export function unavailableImageClassifier(): ImageClassifier {
  return {
    classifyImage: async () => {
      throw new Error('classifier unreachable');
    },
  };
}
export function fakeFaceAgeClassifier(
  verdict: FaceAgeVerdict = { blocked: false, hasRealFace: true, highestMinorScore: 0 },
): FaceAgeClassifier {
  return { checkFaceAge: async () => verdict };
}
export function unavailableFaceAgeClassifier(): FaceAgeClassifier {
  return {
    checkFaceAge: async () => {
      throw new Error('classifier unreachable');
    },
  };
}
export function fakeIdentityBans(): IdentityBans & {
  banned: UserId[];
  unbanned: UserId[];
} {
  const banned: UserId[] = [];
  const unbanned: UserId[] = [];
  return {
    banned,
    unbanned,
    banAuthUser: async (userId) => {
      banned.push(userId);
    },
    unbanAuthUser: async (userId) => {
      unbanned.push(userId);
    },
  };
}
export function fakeCreditsRefunds(
  options: {
    fail?: boolean;
  } = {},
): CreditsRefunds & {
  refunds: Array<{
    userId: UserId;
    reportId: string;
    credits: number;
    idempotencyKey: string;
  }>;
} {
  const refunds: Array<{
    userId: UserId;
    reportId: string;
    credits: number;
    idempotencyKey: string;
  }> = [];
  const seen = new Map<string, string>();
  return {
    refunds,
    refundReport: async (movement) => {
      if (options.fail) throw new Error('refund failed');
      const existing = seen.get(movement.idempotencyKey);
      if (existing) return existing;
      refunds.push(movement);
      const entryId = `entry-${refunds.length}`;
      seen.set(movement.idempotencyKey, entryId);
      return entryId;
    },
  };
}
export function fakeOpsNotifier(): OpsNotifier & {
  events: OpsEvent[];
} {
  const events: OpsEvent[] = [];
  return {
    events,
    notifyOps: async (event) => {
      events.push(event);
    },
  };
}
export function failingOpsNotifier(): OpsNotifier {
  return {
    notifyOps: async () => {
      throw new Error('ops notifier unreachable');
    },
  };
}
export function inMemoryRemovalRequests(): RemovalRequestsRepository & {
  all(): readonly RemovalRequest[];
} {
  const rows: RemovalRequest[] = [];
  return {
    all: () => rows,
    insert: async (_tx: Transaction, request) => {
      rows.push(request);
    },
  };
}
export function fakeHumanVerification(verdict = true): HumanVerification & {
  calls: Array<{
    token: string | null;
    remoteIp: string | null;
  }>;
} {
  const calls: Array<{
    token: string | null;
    remoteIp: string | null;
  }> = [];
  return {
    calls,
    verify: async (input) => {
      calls.push({ token: input.token, remoteIp: input.remoteIp });
      return verdict;
    },
  };
}
