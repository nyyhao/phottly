import type { Page } from '@/server/kernel/application/cursor';
import type { Transaction } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import type { BlockedIdentity } from '../domain/blocked-identity';
import type { Evidence } from '../domain/evidence';
import type { RemovalRequest } from '../domain/removal-request';
import type { Report, ReportTarget } from '../domain/report';
import type { Suspension } from '../domain/suspension';
import type {
  IdentityKind,
  ModerationAction,
  ModerationCategory,
  ModerationSeverity,
  ModerationSource,
  ReportStatus,
} from '../domain/vocabulary';
import type { Violation } from '../domain/violation';
export type ClassifierVerdict = {
  readonly flagged: boolean;
  readonly violation: Violation | null;
};
export interface TextClassifier {
  classifyText(text: string): Promise<ClassifierVerdict>;
}
export type ClassifiableImage =
  | {
      readonly url: string;
    }
  | {
      readonly bytes: Uint8Array;
      readonly contentType: string;
    };
export type ImageCheckMode = 'input' | 'output';
export interface ImageClassifier {
  classifyImage(
    image: ClassifiableImage,
    options: {
      readonly mode: ImageCheckMode;
    },
  ): Promise<ClassifierVerdict>;
}
export type FaceAgeVerdict = {
  readonly blocked: boolean;
  readonly hasRealFace: boolean;
  readonly highestMinorScore: number;
};
export interface FaceAgeClassifier {
  checkFaceAge(image: {
    readonly bytes: Uint8Array;
    readonly contentType: string;
    readonly fileName?: string;
  }): Promise<FaceAgeVerdict>;
}
export interface IdentityBans {
  banAuthUser(
    userId: UserId,
    options: {
      readonly permanent: boolean;
      readonly until: Date | null;
    },
  ): Promise<void>;
  unbanAuthUser(userId: UserId): Promise<void>;
}
export interface CreditsRefunds {
  refundReport(movement: {
    readonly userId: UserId;
    readonly reportId: string;
    readonly credits: number;
    readonly idempotencyKey: string;
  }): Promise<string>;
}
export type OpsEvent =
  | {
      readonly type: 'moderation_block';
      readonly userId: UserId | null;
      readonly source: ModerationSource;
      readonly category: ModerationCategory;
      readonly severity: ModerationSeverity;
      readonly reason: string;
    }
  | {
      readonly type: 'upload_block';
      readonly userId: UserId;
      readonly category: ModerationCategory;
      readonly severity: ModerationSeverity;
      readonly reason: string;
    }
  | {
      readonly type: 'moderation_report';
      readonly reportId: string;
      readonly reporterUserId: UserId;
      readonly reason: string;
    }
  | {
      readonly type: 'removal_request';
      readonly requestId: string;
      readonly urgent: boolean;
      readonly reason: string;
      readonly relationship: string;
      readonly requesterEmail: string;
      readonly locationCount: number;
      readonly excerpt: string;
    };
export interface HumanVerification {
  verify(input: { readonly token: string | null; readonly remoteIp: string | null }): Promise<boolean>;
}
export interface OpsNotifier {
  notifyOps(event: OpsEvent): Promise<void>;
}
export type ModerationEvent = {
  readonly id: string;
  readonly subjectUserId: UserId | null;
  readonly source: ModerationSource;
  readonly category: ModerationCategory;
  readonly severity: ModerationSeverity;
  readonly action: ModerationAction;
  readonly reason: string;
  readonly matchedTerms: readonly string[] | null;
  readonly promptExcerpt: string | null;
  readonly runId: RunId | null;
  readonly detail: Readonly<Record<string, unknown>> | null;
  readonly notifiedAt: Date | null;
  readonly createdAt: Date;
};
export interface EventsRepository {
  insert(tx: Transaction, event: ModerationEvent): Promise<void>;
  markNotified(tx: Transaction, id: string, notifiedAt: Date): Promise<void>;
  recentForSubject(subjectUserId: UserId, limit: number): Promise<readonly ModerationEvent[]>;
}
export interface SuspensionsRepository {
  insert(tx: Transaction, suspension: Suspension): Promise<void>;
  historyForUser(userId: UserId): Promise<readonly Suspension[]>;
  findActive(userId: UserId, now: Date): Promise<Suspension | null>;
  liftActive(tx: Transaction, userId: UserId, liftedAt: Date, liftedBy: UserId | null): Promise<number>;
}
export interface BlockedIdentitiesRepository {
  upsert(tx: Transaction, block: BlockedIdentity): Promise<void>;
  findActive(
    hashes: readonly {
      readonly kind: IdentityKind;
      readonly hmac: string;
    }[],
    now: Date,
  ): Promise<BlockedIdentity | null>;
  liftExpired(tx: Transaction, now: Date): Promise<number>;
}
export interface EvidenceRepository {
  insert(tx: Transaction, evidence: Evidence): Promise<void>;
  purgeExpired(tx: Transaction, now: Date, releasedRetentionDays: number): Promise<number>;
}
export type ReportResolution = {
  readonly status: Extract<ReportStatus, 'upheld' | 'rejected'>;
  readonly refundCredits: number | null;
  readonly resolutionNote: string | null;
  readonly resolvedBy: UserId;
  readonly resolvedAt: Date;
};
export interface ReportsRepository {
  insert(tx: Transaction, report: Report): Promise<Report>;
  findById(id: string): Promise<Report | null>;
  findByReporterAndTarget(reporterUserId: UserId, target: ReportTarget): Promise<Report | null>;
  claim(tx: Transaction, id: string, resolution: ReportResolution): Promise<Report | null>;
  revertClaim(tx: Transaction, id: string): Promise<void>;
  setRefundEntry(tx: Transaction, id: string, refundEntryId: string): Promise<void>;
  listByStatus(filter: {
    readonly status?: ReportStatus;
    readonly cursor?: string;
    readonly limit: number;
  }): Promise<Page<Report>>;
}
export interface RemovalRequestsRepository {
  insert(tx: Transaction, request: RemovalRequest): Promise<void>;
}
