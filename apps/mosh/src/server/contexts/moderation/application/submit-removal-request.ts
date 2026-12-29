import type { Clock, IdGenerator, UnitOfWork } from '@/server/kernel/application/ports';
import type { RateLimiter } from '@/server/kernel/application/rate-limiter';
import { isUrgentRemovalReason, type RemovalRequest } from '../domain/removal-request';
import type { RemovalReason, RemovalRelationship } from '../domain/vocabulary';
import { moderationErrors } from './errors';
import type { HumanVerification, OpsNotifier, RemovalRequestsRepository } from './ports';
const EXCERPT_LENGTH = 500;
const RATE_LIMIT_BUCKET = 'removal-requests';
const RATE_LIMIT = { limit: 5, windowSeconds: 3600 } as const;
export type SubmitRemovalRequestCommand = {
  readonly reason: RemovalReason;
  readonly relationship: RemovalRelationship;
  readonly requesterName: string;
  readonly requesterEmail: string;
  readonly contentLocations: readonly string[];
  readonly description: string;
  readonly accountHint: string | null;
  readonly signature: string;
  readonly humanVerificationToken: string;
  readonly remoteIp: string | null;
};
export type SubmitRemovalRequestDeps = {
  readonly uow: UnitOfWork;
  readonly removalRequests: RemovalRequestsRepository;
  readonly humanVerification: HumanVerification;
  readonly rateLimiter: RateLimiter;
  readonly notifier: OpsNotifier;
  readonly clock: Clock;
  readonly ids: IdGenerator;
};
export const makeSubmitRemovalRequest =
  (deps: SubmitRemovalRequestDeps) =>
  async (command: SubmitRemovalRequestCommand): Promise<RemovalRequest> => {
    const decision = await deps.rateLimiter.consume(
      RATE_LIMIT_BUCKET,
      `ip:${command.remoteIp ?? 'unknown'}`,
      RATE_LIMIT,
    );
    if (!decision.allowed) throw moderationErrors.removalRequestsRateLimited(decision.retryAfterSeconds);
    const verified = await deps.humanVerification.verify({
      token: command.humanVerificationToken,
      remoteIp: command.remoteIp,
    });
    if (!verified) throw moderationErrors.humanVerificationFailed();
    const request: RemovalRequest = {
      id: deps.ids.newId(),
      reason: command.reason,
      relationship: command.relationship,
      requesterName: command.requesterName,
      requesterEmail: command.requesterEmail,
      contentLocations: command.contentLocations,
      description: command.description,
      accountHint: command.accountHint,
      signature: command.signature,
      status: 'open',
      createdAt: deps.clock.now(),
    };
    await deps.uow.run((tx) => deps.removalRequests.insert(tx, request));
    try {
      await deps.notifier.notifyOps({
        type: 'removal_request',
        requestId: request.id,
        urgent: isUrgentRemovalReason(request.reason),
        reason: request.reason,
        relationship: request.relationship,
        requesterEmail: request.requesterEmail,
        locationCount: request.contentLocations.length,
        excerpt: request.description.slice(0, EXCERPT_LENGTH),
      });
    } catch {}
    return request;
  };
