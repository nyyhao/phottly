import { describe, expect, it, vi } from 'vitest';
import { testRequest, testRouteContext, testRouteFactory } from '@/server/kernel/interface/http/testing';
import { AppError } from '@/server/kernel/domain/errors';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, UserId } from '@/server/kernel/domain/brand';
import type { RemovalRequest } from '../../domain/removal-request';
import type { Report } from '../../domain/report';
import type { Suspension } from '../../domain/suspension';
import { createModerationRoutes, type ModerationUseCases } from './routes';
const ADMIN_ID = '00000000-0000-4000-8000-000000000001' as UserId;
const MEMBER_ID = '00000000-0000-4000-8000-000000000002' as UserId;
const ASSET_ID = '00000000-0000-4000-8000-000000000003' as AssetId;
const admin: Actor = { kind: 'user', userId: ADMIN_ID, isAdmin: true };
const member: Actor = { kind: 'user', userId: MEMBER_ID, isAdmin: false };
const sampleReport: Report = {
  id: 'report-1',
  reporterUserId: MEMBER_ID,
  target: { runId: null, slotIndex: null, assetId: ASSET_ID },
  reason: 'unsafe',
  details: 'looks off',
  status: 'pending',
  refundCredits: null,
  refundEntryId: null,
  resolutionNote: null,
  resolvedBy: null,
  resolvedAt: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};
const sampleSuspension: Suspension = {
  id: 'suspension-1',
  userId: MEMBER_ID,
  kind: 'temporary',
  reason: 'spam',
  promptExcerpt: null,
  startsAt: new Date('2026-01-01T00:00:00.000Z'),
  endsAt: new Date('2026-02-01T00:00:00.000Z'),
  liftedAt: null,
  liftedBy: null,
  createdBy: ADMIN_ID,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};
const sampleRemovalRequest: RemovalRequest = {
  id: 'removal-1',
  reason: 'impersonation',
  relationship: 'self',
  requesterName: 'Alex Doe',
  requesterEmail: 'alex@example.com',
  contentLocations: [],
  description: 'A generated photo of me that I never agreed to.',
  accountHint: null,
  signature: 'Alex Doe',
  status: 'open',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};
const removalBody = {
  reason: 'impersonation',
  relationship: 'self',
  requesterName: 'Alex Doe',
  requesterEmail: 'alex@example.com',
  contentLocations: ['https://example.org/p/abc'],
  description: 'A generated photo of me that I never agreed to.',
  accountHint: '',
  signature: 'Alex Doe',
  goodFaith: true,
  accurate: true,
  turnstileToken: 'token-1',
};
function build(actor: Actor | null, overrides: Partial<ModerationUseCases> = {}) {
  const useCases: ModerationUseCases = {
    reportAsset: vi.fn(async () => sampleReport),
    listReports: vi.fn(async () => ({ items: [sampleReport], nextCursor: null })),
    resolveReport: vi.fn(async () => ({ ...sampleReport, status: 'upheld' as const })),
    suspendUser: vi.fn(async () => sampleSuspension),
    liftSuspension: vi.fn(async () => {}),
    submitRemovalRequest: vi.fn(async () => sampleRemovalRequest),
    ...overrides,
  };
  const routes = createModerationRoutes(
    testRouteFactory({
      actor: actor as Extract<
        Actor,
        {
          kind: 'user';
        }
      > | null,
    }),
    () => useCases,
  );
  return { routes, useCases };
}
describe('createModerationRoutes', () => {
  describe('createReport', () => {
    it('creates a report for a signed-in user', async () => {
      const { routes, useCases } = build(member);
      const response = await routes.createReport(
        testRequest({ method: 'POST', body: { runId: null, assetId: ASSET_ID, reason: 'unsafe', details: 'x' } }),
        testRouteContext(),
      );
      expect(response.status).toBe(201);
      const body = await response.json();
      expect(body.id).toBe('report-1');
      expect(useCases.reportAsset).toHaveBeenCalledWith(
        expect.objectContaining({ reason: 'unsafe', details: 'x' }),
      );
    });
    it('refuses an anonymous caller with 401', async () => {
      const { routes } = build(null);
      const response = await routes.createReport(
        testRequest({ method: 'POST', body: { assetId: ASSET_ID, reason: 'unsafe', details: 'x' } }),
        testRouteContext(),
      );
      expect(response.status).toBe(401);
    });
    it('refuses a body missing required fields with 400', async () => {
      const { routes } = build(member);
      const response = await routes.createReport(
        testRequest({ method: 'POST', body: { reason: 'unsafe' } }),
        testRouteContext(),
      );
      expect(response.status).toBe(400);
    });
  });
  describe('listAdminReports', () => {
    it('lists reports for an admin', async () => {
      const { routes } = build(admin);
      const response = await routes.listAdminReports(
        testRequest({ url: 'http://localhost/x?status=pending' }),
        testRouteContext(),
      );
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.items).toHaveLength(1);
    });
    it('refuses a non-admin actor with 403', async () => {
      const { routes } = build(member);
      const response = await routes.listAdminReports(testRequest(), testRouteContext());
      expect(response.status).toBe(403);
    });
  });
  describe('resolveAdminReport', () => {
    it('resolves a report and maps the domain error kind to a status', async () => {
      const { routes, useCases } = build(admin, {
        resolveReport: vi.fn(async () => {
          throw new AppError('conflict', 'moderation.report_already_resolved', 'Already resolved.');
        }),
      });
      const response = await routes.resolveAdminReport(
        testRequest({ method: 'POST', body: { outcome: 'upheld', refundCredits: 10 } }),
        testRouteContext({ id: 'report-1' }),
      );
      expect(response.status).toBe(409);
      expect(useCases.resolveReport).toHaveBeenCalled();
    });
  });
  describe('createSuspension', () => {
    it('creates a suspension for an admin', async () => {
      const { routes } = build(admin);
      const response = await routes.createSuspension(
        testRequest({ method: 'POST', body: { kind: 'temporary', reason: 'spam', days: 30 } }),
        testRouteContext({ id: MEMBER_ID }),
      );
      expect(response.status).toBe(201);
    });
    it('refuses an invalid kind with 400', async () => {
      const { routes } = build(admin);
      const response = await routes.createSuspension(
        testRequest({ method: 'POST', body: { kind: 'forever', reason: 'spam' } }),
        testRouteContext({ id: MEMBER_ID }),
      );
      expect(response.status).toBe(400);
    });
  });
  describe('liftSuspension', () => {
    it('lifts a suspension for an admin', async () => {
      const { routes, useCases } = build(admin);
      const response = await routes.liftSuspension(
        testRequest({ method: 'POST', body: {} }),
        testRouteContext({ id: MEMBER_ID, suspensionId: 'suspension-1' }),
      );
      expect(response.status).toBe(204);
      expect(useCases.liftSuspension).toHaveBeenCalledWith(expect.objectContaining({ userId: MEMBER_ID }));
    });
  });
  describe('createRemovalRequest', () => {
    it('takes a request from an anonymous caller, passing the Turnstile token and client IP', async () => {
      vi.stubEnv('TRUSTED_IP_HEADER', 'cf-connecting-ip');
      try {
        const { routes, useCases } = build(null);
        const response = await routes.createRemovalRequest(
          testRequest({ method: 'POST', body: removalBody, headers: { 'cf-connecting-ip': '203.0.113.7' } }),
          testRouteContext(),
        );
        expect(response.status).toBe(201);
        expect(await response.json()).toEqual({ id: 'removal-1' });
        expect(useCases.submitRemovalRequest).toHaveBeenCalledWith(
          expect.objectContaining({
            humanVerificationToken: 'token-1',
            remoteIp: '203.0.113.7',
            accountHint: null,
          }),
        );
      } finally {
        vi.unstubAllEnvs();
      }
    });
    it('refuses a request without both statements ticked', async () => {
      const { routes, useCases } = build(null);
      const response = await routes.createRemovalRequest(
        testRequest({ method: 'POST', body: { ...removalBody, goodFaith: false } }),
        testRouteContext(),
      );
      expect(response.status).toBe(400);
      expect(useCases.submitRemovalRequest).not.toHaveBeenCalled();
    });
    it('refuses a request with no Turnstile token', async () => {
      const { routes } = build(null);
      const response = await routes.createRemovalRequest(
        testRequest({ method: 'POST', body: { ...removalBody, turnstileToken: '' } }),
        testRouteContext(),
      );
      expect(response.status).toBe(400);
    });
  });
});
