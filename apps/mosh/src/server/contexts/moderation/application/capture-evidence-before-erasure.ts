import type { Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { createBlockedIdentity } from '../domain/blocked-identity';
import { createEvidence } from '../domain/evidence';
import { HOLD_PROFILES, classifyHoldTier, holdWindow, severityForTier } from '../domain/hold-policy';
import { isSuspensionActive } from '../domain/suspension';
import type { ClassifierCategory } from '../domain/vocabulary';
import { hashIdentity } from './identity-hash';
import type {
  BlockedIdentitiesRepository,
  EvidenceRepository,
  EventsRepository,
  SuspensionsRepository,
} from './ports';
export type CaptureEvidenceCommand = {
  readonly userId: UserId;
  readonly email: string | null;
};
export type CaptureEvidenceResult = {
  readonly evidenceId: string;
  readonly blockedIdentity: boolean;
} | null;
export type CaptureEvidenceDeps = {
  readonly uow: UnitOfWork;
  readonly suspensions: SuspensionsRepository;
  readonly events: EventsRepository;
  readonly evidence: EvidenceRepository;
  readonly blockedIdentities: BlockedIdentitiesRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly hmacSecret: string;
};
const RECENT_EVENTS_LIMIT = 200;
export const makeCaptureEvidenceBeforeErasure =
  (deps: CaptureEvidenceDeps) =>
  async (command: CaptureEvidenceCommand): Promise<CaptureEvidenceResult> => {
    const [suspensionHistory, recentEvents] = await Promise.all([
      deps.suspensions.historyForUser(command.userId),
      deps.events.recentForSubject(command.userId, RECENT_EVENTS_LIMIT),
    ]);
    const now = deps.clock.now();
    const tier = classifyHoldTier({
      hadPermanentSuspension: suspensionHistory.some((suspension) => suspension.kind === 'permanent'),
      hasActiveSuspension: suspensionHistory.some((suspension) => isSuspensionActive(suspension, now)),
      eventCategories: recentEvents
        .map((event) => event.category)
        .filter((category): category is ClassifierCategory => category !== 'admin_action'),
      eventSeverities: recentEvents.map((event) => event.severity),
    });
    if (tier === null) return null;
    const profile = HOLD_PROFILES[tier];
    const window = holdWindow(now, profile);
    const latestSuspension = suspensionHistory[0] ?? null;
    const latestEvent = recentEvents[0] ?? null;
    const emailHmac = hashIdentity(deps.hmacSecret, 'email', command.email ?? command.userId);
    const reason = latestSuspension?.reason ?? latestEvent?.reason ?? 'Enforcement history retained at deletion.';
    const evidenceSeverity = latestSuspension?.kind ?? latestEvent?.severity ?? 'unknown';
    const blockSeverity = severityForTier(tier);
    const evidence = createEvidence({
      id: deps.ids.newId(),
      subjectUserId: command.userId,
      emailHmac,
      email: profile.basis === 'legal_obligation' ? command.email : null,
      severity: evidenceSeverity,
      reason,
      category: latestEvent?.category ?? 'account_enforcement',
      promptExcerpt: latestSuspension?.promptExcerpt ?? latestEvent?.promptExcerpt ?? null,
      matchedTerms: latestEvent?.matchedTerms ?? null,
      evidence: { suspensions: suspensionHistory, events: recentEvents, tier },
      holdBasis: profile.basis,
      holdExpiresAt: window.holdExpiresAt,
      reviewDueAt: window.reviewDueAt,
      capturedAt: now,
      capturedReason: 'account_deletion',
    });
    const block = command.email
      ? createBlockedIdentity({
          id: deps.ids.newId(),
          kind: 'email',
          identityHmac: hashIdentity(deps.hmacSecret, 'email', command.email),
          reason,
          severity: blockSeverity,
          permanent: profile.permanentBlock,
          expiresAt: profile.permanentBlock ? null : window.holdExpiresAt,
          originUserId: command.userId,
          evidenceId: evidence.id,
          createdAt: now,
        })
      : null;
    await deps.uow.run(async (tx) => {
      await deps.evidence.insert(tx, evidence);
      if (block) await deps.blockedIdentities.upsert(tx, block);
    });
    return { evidenceId: evidence.id, blockedIdentity: block !== null };
  };
