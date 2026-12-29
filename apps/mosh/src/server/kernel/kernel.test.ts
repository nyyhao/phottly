import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { UserId } from './domain/brand';
import { AppError, isRetryable } from './domain/errors';
import { decodeCursor, encodeCursor } from './application/cursor';
import { createRouteFactory } from './interface/http/route';
import { recordingLogger } from './testing/fakes';
const user = { kind: 'user' as const, userId: '11111111-1111-4111-8111-111111111111' as UserId, isAdmin: false };
const admin = { ...user, isAdmin: true };
const noParams = { params: Promise.resolve({}) };
function request(url: string, init?: ConstructorParameters<typeof NextRequest>[1]) {
  return new NextRequest(new URL(url, 'http://localhost'), init);
}
describe('AppError', () => {
  it('retries only unavailable and rate-limited errors', () => {
    expect(isRetryable(new AppError('unavailable', 'x', 'm'))).toBe(true);
    expect(isRetryable(new AppError('rate_limited', 'x', 'm'))).toBe(true);
    expect(isRetryable(new AppError('invalid', 'x', 'm'))).toBe(false);
    expect(isRetryable(new Error('raw'))).toBe(false);
  });
});
describe('cursor', () => {
  it('round-trips microsecond timestamps verbatim', () => {
    const cursor = { createdAt: '2026-09-16T21:23:10.166123+00:00', id: '0192e1a4-0000-7000-8000-000000000001' };
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  });
  it('refuses tampered cursors as an invalid request', () => {
    expect(() => decodeCursor('not-a-cursor')).toThrowError(
      expect.objectContaining({ code: 'kernel.invalid_cursor' }),
    );
  });
});
describe('route factory', () => {
  const build = (actor: typeof user | null) => {
    const logger = recordingLogger();
    const defineRoute = createRouteFactory({ logger, resolveActor: async () => actor });
    return { defineRoute, logger };
  };
  it('refuses anonymous callers on user routes with 401', async () => {
    const { defineRoute } = build(null);
    const route = defineRoute({ access: 'user', handle: async () => ({ ok: true }) });
    const response = await route(request('/api/v1/me'), noParams);
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: 'kernel.unauthenticated' } });
  });
  it('refuses non-admins on admin routes with 403', async () => {
    const { defineRoute } = build(user);
    const route = defineRoute({ access: 'admin', handle: async () => ({ ok: true }) });
    expect((await route(request('/api/v1/admin/users'), noParams)).status).toBe(403);
  });
  it('passes parsed params, query and body to the handler', async () => {
    const { defineRoute } = build(admin);
    const route = defineRoute({
      access: 'admin',
      params: z.object({ runId: z.uuid() }),
      query: z.object({ limit: z.coerce.number().int() }),
      body: z.object({ note: z.string() }),
      successStatus: 201,
      handle: async ({ params, query, body, actor }) => ({ params, query, body, admin: actor.isAdmin }),
    });
    const runId = '0192e1a4-0000-7000-8000-000000000001';
    const response = await route(
      request(`/api/v1/admin/runs/${runId}?limit=5`, { method: 'POST', body: JSON.stringify({ note: 'hi' }) }),
      { params: Promise.resolve({ runId }) },
    );
    expect(response.status).toBe(201);
    expect(response.headers.get('x-request-id')).toBeTruthy();
    expect(await response.json()).toEqual({
      params: { runId },
      query: { limit: 5 },
      body: { note: 'hi' },
      admin: true,
    });
  });
  it('turns schema failures into 400 with a stable code', async () => {
    const { defineRoute } = build(user);
    const route = defineRoute({
      access: 'user',
      query: z.object({ limit: z.coerce.number().int() }),
      handle: async () => ({}),
    });
    const response = await route(request('/api/v1/runs?limit=abc'), noParams);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'kernel.invalid_query' } });
  });
  it('maps AppError kinds to statuses and hides unknown errors', async () => {
    const { defineRoute, logger } = build(user);
    const refused = defineRoute({
      access: 'user',
      handle: async () => {
        throw new AppError('payment_required', 'credits.insufficient', 'Not enough credits.');
      },
    });
    const crashed = defineRoute({
      access: 'user',
      handle: async () => {
        throw new Error('connection reset by provider xyz');
      },
    });
    const refusedResponse = await refused(request('/api/v1/runs', { method: 'POST' }), noParams);
    expect(refusedResponse.status).toBe(402);
    expect(await refusedResponse.json()).toMatchObject({ error: { code: 'credits.insufficient' } });
    const crashedResponse = await crashed(request('/api/v1/runs', { method: 'POST' }), noParams);
    expect(crashedResponse.status).toBe(500);
    const body = await crashedResponse.json();
    expect(JSON.stringify(body)).not.toContain('provider xyz');
    expect(logger.records.some((record) => record.level === 'error')).toBe(true);
  });
  it('answers 204 when a handler returns nothing', async () => {
    const { defineRoute } = build(user);
    const route = defineRoute({ access: 'user', handle: async () => undefined });
    expect((await route(request('/api/v1/push-tokens', { method: 'DELETE' }), noParams)).status).toBe(204);
  });
});
