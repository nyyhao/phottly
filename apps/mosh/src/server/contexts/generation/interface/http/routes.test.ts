import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import { modeCatalogResponse } from '@/contracts/generation';
import type { Actor } from '@/server/kernel/application/ports';
import type { AssetId, RunId, UserId } from '@/server/kernel/domain/brand';
import { createRouteFactory } from '@/server/kernel/interface/http/route';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { generationErrors } from '../../application/errors';
import { createGenerationRoutes, type GenerationHttpUseCases } from './routes';
const USER: Actor = { kind: 'user', userId: 'user-1' as UserId, isAdmin: false };
const ADMIN: Actor = { kind: 'user', userId: 'admin-1' as UserId, isAdmin: true };
const RUN_ID = '00000000-0000-7000-8000-000000000001' as RunId;
function fakeUseCases(overrides: Partial<GenerationHttpUseCases> = {}): GenerationHttpUseCases {
  return {
    startRun: vi.fn(),
    quoteRun: vi.fn(),
    getModeCatalog: vi.fn(),
    getRun: vi.fn(),
    listRuns: vi.fn(),
    cancelRun: vi.fn(),
    deleteRun: vi.fn(),
    regenerateSlot: vi.fn(),
    resolveInspirationLink: vi.fn(),
    listQueue: vi.fn(),
    getRunTrace: vi.fn(),
    providerUsage: vi.fn(),
    ...overrides,
  } as unknown as GenerationHttpUseCases;
}
function buildRoutes(actor: Actor | null, useCases: GenerationHttpUseCases) {
  const defineRoute = createRouteFactory({ logger: recordingLogger(), resolveActor: async () => actor as never });
  return createGenerationRoutes(defineRoute, () => useCases);
}
function jsonRequest(url: string, body?: unknown, headers?: Record<string, string>): NextRequest {
  return new NextRequest(new URL(url, 'http://localhost'), {
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
    headers,
  });
}
function getRequest(url: string): NextRequest {
  return new NextRequest(new URL(url, 'http://localhost'));
}
describe('generation http routes', () => {
  describe('getModeCatalog', () => {
    it('maps the catalog to the response contract', async () => {
      const useCases = fakeUseCases({
        getModeCatalog: vi.fn(async () => [
          {
            key: 'posts',
            labels: { product: 'Photoshoot', short: 'Photoshoot' },
            outputKind: 'image',
            surfaces: { allowed: ['studio'], default: 'studio' },
            subject: 'required',
            outputs: { min: 1, max: 4, default: 2, offered: [1, 2, 4] },
            teaserEligible: true,
            locked: null,
            regeneration: { allowed: true, reason: null },
            models: [
              {
                key: 'nano-banana-2',
                label: 'Nano Banana 2',
                isDefault: true,
                planningFeeCredits: null,
                prices: [{ renderSpec: { kind: 'image', resolution: '1K' }, perOutputCredits: 5 }],
              },
            ],
            input: {
              schema: {
                type: 'object',
                properties: { prompt: { type: 'string', maxLength: 200 } },
                required: ['prompt'],
              },
              references: [
                { field: 'baseImageAssetId', kind: 'asset', mediaType: 'image', purposes: ['face', 'reference'] },
                { field: 'partnerPersonaId', kind: 'persona' },
              ],
              adminOnlyFields: ['internalNote'],
            },
          },
        ]) as GenerationHttpUseCases['getModeCatalog'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.getModeCatalog(getRequest('/api/v1/modes'), { params: Promise.resolve({}) });
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body).toEqual([
        expect.objectContaining({
          key: 'posts',
          outputs: { min: 1, max: 4, default: 2, offered: [1, 2, 4] },
          input: {
            schema: {
              type: 'object',
              properties: { prompt: { type: 'string', maxLength: 200 } },
              required: ['prompt'],
            },
            references: [
              { field: 'baseImageAssetId', kind: 'asset', mediaType: 'image', purposes: ['face', 'reference'] },
              { field: 'partnerPersonaId', kind: 'persona' },
            ],
            adminOnlyFields: ['internalNote'],
          },
        }),
      ]);
      expect(modeCatalogResponse.parse(body)[0]).toMatchObject({ key: 'posts' });
      expect(useCases.getModeCatalog).toHaveBeenCalledWith(USER);
    });
    it('refuses an unauthenticated request', async () => {
      const routes = buildRoutes(null, fakeUseCases());
      const response = await routes.getModeCatalog(getRequest('/api/v1/modes'), { params: Promise.resolve({}) });
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({
        error: { code: 'kernel.unauthenticated', message: expect.any(String) },
      });
    });
  });
  describe('quoteRun', () => {
    it('refuses a body missing the required mode field', async () => {
      const routes = buildRoutes(USER, fakeUseCases());
      const response = await routes.quoteRun(jsonRequest('/api/v1/quotes', { input: {} }), {
        params: Promise.resolve({}),
      });
      expect(response.status).toBe(400);
      const body = await response.json();
      expect(body.error.code).toBe('kernel.invalid_body');
    });
    it('maps a quote to the response contract', async () => {
      const useCases = fakeUseCases({
        quoteRun: vi.fn(async () => ({
          chargedCredits: 10,
          planningFeeCredits: 2,
          perOutputCredits: 4,
          outputs: 2,
          model: 'nano-banana-2',
        })) as GenerationHttpUseCases['quoteRun'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.quoteRun(jsonRequest('/api/v1/quotes', { mode: 'posts', input: {} }), {
        params: Promise.resolve({}),
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        chargedCredits: 10,
        planningFeeCredits: 2,
        perOutputCredits: 4,
        outputs: 2,
        model: 'nano-banana-2',
      });
    });
  });
  describe('startRun', () => {
    it('passes the Idempotency-Key header through as the client request id and returns 201', async () => {
      const useCases = fakeUseCases({
        startRun: vi.fn(async () => ({
          runId: RUN_ID,
          status: 'queued',
          chargedCredits: 5,
          created: true,
        })) as GenerationHttpUseCases['startRun'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.startRun(
        jsonRequest('/api/v1/runs', { mode: 'posts', input: {} }, { 'idempotency-key': 'client-key-1' }),
        { params: Promise.resolve({}) },
      );
      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ runId: RUN_ID, status: 'queued', chargedCredits: 5, created: true });
      expect(useCases.startRun).toHaveBeenCalledWith(
        expect.objectContaining({ clientRequestId: 'client-key-1', origin: 'web' }),
      );
    });
    it('maps a payment_required error to 402', async () => {
      const useCases = fakeUseCases({
        startRun: vi.fn(async () => {
          throw generationErrors.entitlementMissing('video');
        }) as GenerationHttpUseCases['startRun'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.startRun(jsonRequest('/api/v1/runs', { mode: 'video', input: {} }), {
        params: Promise.resolve({}),
      });
      expect(response.status).toBe(402);
      expect((await response.json()).error.code).toBe('generation.entitlement_missing');
    });
  });
  describe('listRuns', () => {
    it('passes the cursor and limit query through and returns the page as-is', async () => {
      const useCases = fakeUseCases({
        listRuns: vi.fn(async () => ({
          items: [],
          nextCursor: 'next-page',
        })) as GenerationHttpUseCases['listRuns'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.listRuns(getRequest('/api/v1/runs?cursor=abc&limit=10&surface=studio'), {
        params: Promise.resolve({}),
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ items: [], nextCursor: 'next-page' });
      expect(useCases.listRuns).toHaveBeenCalledWith(
        USER,
        expect.objectContaining({ cursor: 'abc', limit: 10, surface: 'studio' }),
      );
    });
  });
  describe('getRun', () => {
    it('maps not_found to a 404 envelope', async () => {
      const useCases = fakeUseCases({
        getRun: vi.fn(async () => {
          throw generationErrors.runNotFound();
        }) as GenerationHttpUseCases['getRun'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.getRun(getRequest(`/api/v1/runs/${RUN_ID}`), {
        params: Promise.resolve({ runId: RUN_ID }),
      });
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({
        error: { code: 'generation.run_not_found', message: expect.any(String) },
      });
    });
  });
  describe('deleteRun', () => {
    it('returns 204 with no body on success', async () => {
      const useCases = fakeUseCases({
        deleteRun: vi.fn(async () => undefined) as GenerationHttpUseCases['deleteRun'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.deleteRun(getRequest(`/api/v1/runs/${RUN_ID}`), {
        params: Promise.resolve({ runId: RUN_ID }),
      });
      expect(response.status).toBe(204);
      expect(useCases.deleteRun).toHaveBeenCalledWith(USER, RUN_ID);
    });
    it('maps a running run to a conflict', async () => {
      const useCases = fakeUseCases({
        deleteRun: vi.fn(async () => {
          throw generationErrors.runNotFinished();
        }) as GenerationHttpUseCases['deleteRun'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.deleteRun(getRequest(`/api/v1/runs/${RUN_ID}`), {
        params: Promise.resolve({ runId: RUN_ID }),
      });
      expect(response.status).toBe(409);
      expect((await response.json()).error.code).toBe('generation.run_not_finished');
    });
  });
  describe('resolveInspirationLink', () => {
    it('resolves a link and returns 201 with the stored asset id', async () => {
      const useCases = fakeUseCases({
        resolveInspirationLink: vi.fn(async () => ({
          assetId: '00000000-0000-7000-8000-000000000099' as AssetId,
          sourceUrl: 'https://www.pinterest.com/pin/123/',
        })) as GenerationHttpUseCases['resolveInspirationLink'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.resolveInspirationLink(
        jsonRequest('/api/v1/inspiration-links/resolutions', { url: 'https://pin.it/abc123' }),
        { params: Promise.resolve({}) },
      );
      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({
        assetId: '00000000-0000-7000-8000-000000000099',
        sourceUrl: 'https://www.pinterest.com/pin/123/',
      });
      expect(useCases.resolveInspirationLink).toHaveBeenCalledWith(USER, 'https://pin.it/abc123');
    });
    it('refuses a body missing the url field', async () => {
      const routes = buildRoutes(USER, fakeUseCases());
      const response = await routes.resolveInspirationLink(
        jsonRequest('/api/v1/inspiration-links/resolutions', {}),
        {
          params: Promise.resolve({}),
        },
      );
      expect(response.status).toBe(400);
    });
    it('maps an unusable link to a 400 envelope', async () => {
      const useCases = fakeUseCases({
        resolveInspirationLink: vi.fn(async () => {
          throw generationErrors.inspirationLinkUnusable();
        }) as GenerationHttpUseCases['resolveInspirationLink'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.resolveInspirationLink(
        jsonRequest('/api/v1/inspiration-links/resolutions', { url: 'https://example.com/no-image' }),
        { params: Promise.resolve({}) },
      );
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe('generation.inspiration_link_unusable');
    });
  });
  describe('regenerateSlot', () => {
    it('coerces the slot index and passes the idempotency key through', async () => {
      const useCases = fakeUseCases({
        regenerateSlot: vi.fn(async () => ({
          runId: RUN_ID,
          status: 'queued',
          chargedCredits: 0,
          created: true,
        })) as GenerationHttpUseCases['regenerateSlot'],
      });
      const routes = buildRoutes(USER, useCases);
      const response = await routes.regenerateSlot(
        jsonRequest(`/api/v1/runs/${RUN_ID}/slots/2/regenerations`, undefined, { 'idempotency-key': 'regen-1' }),
        { params: Promise.resolve({ runId: RUN_ID, index: '2' }) },
      );
      expect(response.status).toBe(201);
      expect(useCases.regenerateSlot).toHaveBeenCalledWith(
        expect.objectContaining({ runId: RUN_ID, slotIndex: 2, clientRequestId: 'regen-1' }),
      );
    });
  });
  describe('admin routes', () => {
    it('refuses a non-admin actor with 403', async () => {
      const routes = buildRoutes(USER, fakeUseCases());
      const response = await routes.adminListRuns(getRequest('/api/v1/admin/runs'), {
        params: Promise.resolve({}),
      });
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ error: { code: 'kernel.admin_only', message: expect.any(String) } });
    });
    it('lists the queue for an admin actor', async () => {
      const useCases = fakeUseCases({
        listQueue: vi.fn(async () => ({ items: [], nextCursor: null })) as GenerationHttpUseCases['listQueue'],
      });
      const routes = buildRoutes(ADMIN, useCases);
      const response = await routes.adminListRuns(getRequest('/api/v1/admin/runs?status=failed'), {
        params: Promise.resolve({}),
      });
      expect(response.status).toBe(200);
      expect(useCases.listQueue).toHaveBeenCalledWith(ADMIN, expect.objectContaining({ status: 'failed' }));
    });
    it('reads a run trace for an admin actor', async () => {
      const useCases = fakeUseCases({
        getRunTrace: vi.fn(async () => ({
          run: {
            id: RUN_ID,
            mode: 'posts',
            surface: 'studio',
            subjectPersonaId: null,
            status: 'completed',
            stage: null,
            requestedOutputs: 1,
            deliveredCount: 1,
            chargedCredits: 5,
            refundedCredits: 0,
            failure: null,
            createdAt: new Date('2026-01-01T00:00:00Z'),
            startedAt: new Date('2026-01-01T00:00:01Z'),
            finishedAt: new Date('2026-01-01T00:00:02Z'),
            cancelledAt: null,
            referenceAssetIds: [],
            slots: [],
          },
          input: { prompt: 'a scene' },
          renderModel: 'gpt-image-2',
          providerCalls: [],
        })) as GenerationHttpUseCases['getRunTrace'],
      });
      const routes = buildRoutes(ADMIN, useCases);
      const response = await routes.adminGetRunTrace(getRequest(`/api/v1/admin/runs/${RUN_ID}/trace`), {
        params: Promise.resolve({ id: RUN_ID }),
      });
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.run.createdAt).toBe('2026-01-01T00:00:00.000Z');
      expect(body.providerCalls).toEqual([]);
    });
    it('defaults provider usage to the last 24 hours when `since` is omitted', async () => {
      const useCases = fakeUseCases({
        providerUsage: vi.fn(async () => ({
          calls: [{ provider: 'openai', status: 'succeeded', count: 3 }],
          fallbacks: [{ provider: 'kie', count: 1 }],
        })) as GenerationHttpUseCases['providerUsage'],
      });
      const routes = buildRoutes(ADMIN, useCases);
      const response = await routes.adminProviderUsage(getRequest('/api/v1/admin/provider-usage'), {
        params: Promise.resolve({}),
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        calls: [{ provider: 'openai', status: 'succeeded', count: 3 }],
        fallbacks: [{ provider: 'kie', count: 1 }],
      });
      const [, since] = vi.mocked(useCases.providerUsage).mock.calls[0]!;
      expect(Date.now() - since.getTime()).toBeLessThan(25 * 60 * 60 * 1000);
    });
  });
});
