import { describe, expect, it } from 'vitest';
import type { RateLimiter } from '@/server/kernel/application/rate-limiter';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import {
  makeSubmitRemovalRequest,
  type SubmitRemovalRequestCommand,
  type SubmitRemovalRequestDeps,
} from './submit-removal-request';
import { fakeHumanVerification, fakeOpsNotifier, inMemoryRemovalRequests } from './testing/fakes';
const command: SubmitRemovalRequestCommand = {
  reason: 'impersonation',
  relationship: 'self',
  requesterName: 'Alex Doe',
  requesterEmail: 'alex@example.com',
  contentLocations: ['https://example.org/p/abc'],
  description: 'A generated photo of me that I never agreed to.',
  accountHint: null,
  signature: 'Alex Doe',
  humanVerificationToken: 'token-1',
  remoteIp: '203.0.113.7',
};
function fakeRateLimiter(allowed = true): RateLimiter & {
  calls: Array<{
    bucket: string;
    key: string;
  }>;
} {
  const calls: Array<{
    bucket: string;
    key: string;
  }> = [];
  return {
    calls,
    consume: async (bucket, key) => {
      calls.push({ bucket, key });
      return { allowed, retryAfterSeconds: allowed ? 0 : 1800 };
    },
  };
}
function build(overrides: Partial<Omit<SubmitRemovalRequestDeps, 'removalRequests'>> = {}) {
  const removalRequests = inMemoryRemovalRequests();
  const notifier = fakeOpsNotifier();
  const humanVerification = fakeHumanVerification();
  const rateLimiter = fakeRateLimiter();
  const deps: SubmitRemovalRequestDeps = {
    uow: immediateUnitOfWork(),
    removalRequests,
    humanVerification,
    rateLimiter,
    notifier,
    clock: fixedClock('2026-09-22T12:00:00Z'),
    ids: sequentialIds(),
    ...overrides,
  };
  return { submit: makeSubmitRemovalRequest(deps), removalRequests, notifier, humanVerification, rateLimiter };
}
describe('submitRemovalRequest', () => {
  it('verifies the Turnstile token with the caller IP, stores the request open and tells ops', async () => {
    const { submit, removalRequests, notifier, humanVerification } = build();
    const request = await submit(command);
    expect(humanVerification.calls).toEqual([{ token: 'token-1', remoteIp: '203.0.113.7' }]);
    expect(removalRequests.all()).toEqual([request]);
    expect(request).toMatchObject({
      status: 'open',
      requesterEmail: 'alex@example.com',
      contentLocations: command.contentLocations,
    });
    expect(notifier.events).toEqual([
      {
        type: 'removal_request',
        requestId: request.id,
        urgent: false,
        reason: 'impersonation',
        relationship: 'self',
        requesterEmail: 'alex@example.com',
        locationCount: 1,
        excerpt: command.description,
      },
    ]);
  });
  it.each(['intimate_imagery', 'minor'] as const)('flags a %s request as urgent', async (reason) => {
    const { submit, notifier } = build();
    await submit({ ...command, reason });
    expect(notifier.events[0]).toMatchObject({ urgent: true });
  });
  it('caps requests per IP, before the human check', async () => {
    const humanVerification = fakeHumanVerification();
    const rateLimiter = fakeRateLimiter(false);
    const { submit, removalRequests } = build({ humanVerification, rateLimiter });
    await expect(submit(command)).rejects.toMatchObject({
      kind: 'rate_limited',
      details: { retryAfterSeconds: 1800 },
    });
    expect(rateLimiter.calls).toEqual([{ bucket: 'removal-requests', key: 'ip:203.0.113.7' }]);
    expect(humanVerification.calls).toHaveLength(0);
    expect(removalRequests.all()).toHaveLength(0);
  });
  it('refuses and stores nothing when the human check fails', async () => {
    const { submit, removalRequests, notifier } = build({ humanVerification: fakeHumanVerification(false) });
    await expect(submit(command)).rejects.toMatchObject({ code: 'moderation.human_verification_failed' });
    expect(removalRequests.all()).toHaveLength(0);
    expect(notifier.events).toHaveLength(0);
  });
  it('keeps the request when the ops ping fails', async () => {
    const { submit, removalRequests } = build({
      notifier: {
        notifyOps: async () => {
          throw new Error('queue down');
        },
      },
    });
    await expect(submit(command)).resolves.toMatchObject({ status: 'open' });
    expect(removalRequests.all()).toHaveLength(1);
  });
  it('cuts the ops excerpt down, but stores the whole description', async () => {
    const { submit, removalRequests, notifier } = build();
    const description = 'x'.repeat(1200);
    await submit({ ...command, description });
    expect(removalRequests.all()[0]?.description).toHaveLength(1200);
    expect(notifier.events[0]).toMatchObject({ excerpt: 'x'.repeat(500) });
  });
});
