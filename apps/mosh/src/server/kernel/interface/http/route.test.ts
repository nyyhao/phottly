import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '../../application/ports';
import type { UserId } from '../../domain/brand';
import { inMemoryRateLimiter } from '../../testing/fakes';
import { RATE_LIMITS } from './rate-limits';
import { testRequest, testRouteContext, testRouteFactory } from './testing';
const user: Actor = { kind: 'user', userId: 'user-1' as UserId, isAdmin: false };
describe('createRouteFactory', () => {
  it('stamps x-request-id on an ordinary JSON response', async () => {
    const defineRoute = testRouteFactory();
    const handler = defineRoute({ access: 'public', handle: async () => ({ ok: true }) });
    const response = await handler(testRequest(), testRouteContext());
    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBeTruthy();
    await expect(response.json()).resolves.toEqual({ ok: true });
  });
  it('echoes a well-formed x-request-id and replaces a malformed one', async () => {
    const defineRoute = testRouteFactory();
    const handler = defineRoute({ access: 'public', handle: async () => ({ ok: true }) });
    const good = await handler(testRequest({ headers: { 'x-request-id': 'req_01.AB-cd' } }), testRouteContext());
    expect(good.headers.get('x-request-id')).toBe('req_01.AB-cd');
    const tooLong = await handler(
      testRequest({ headers: { 'x-request-id': 'a'.repeat(300) } }),
      testRouteContext(),
    );
    expect(tooLong.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
    const wrongShape = await handler(
      testRequest({ headers: { 'x-request-id': 'forged id/entry; x' } }),
      testRouteContext(),
    );
    expect(wrongShape.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
  });
  it('stamps x-request-id on a redirect response without throwing', async () => {
    const defineRoute = testRouteFactory();
    const handler = defineRoute({
      access: 'public',
      handle: async () => Response.redirect('https://example.com/target', 302),
    });
    const response = await handler(testRequest(), testRouteContext());
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://example.com/target');
    expect(response.headers.get('x-request-id')).toBeTruthy();
  });
  describe('rateLimit', () => {
    it('still works when no rateLimiter is configured (route contract tests)', async () => {
      const defineRoute = testRouteFactory({ actor: user });
      const handler = defineRoute({
        access: 'user',
        rateLimit: { bucket: 'reports', by: 'user' },
        handle: async () => ({ ok: true }),
      });
      const response = await handler(testRequest(), testRouteContext());
      expect(response.status).toBe(200);
    });
    it('answers 429 with Retry-After and the standard error envelope once a bucket is exhausted', async () => {
      const [bucket, limits] = Object.entries(RATE_LIMITS)[0]!;
      const defineRoute = testRouteFactory({ actor: user, rateLimiter: inMemoryRateLimiter() });
      const handler = defineRoute({
        access: 'user',
        rateLimit: { bucket: bucket as keyof typeof RATE_LIMITS, by: 'user' },
        handle: async () => ({ ok: true }),
      });
      for (let i = 0; i < limits.limit; i += 1) {
        const response = await handler(testRequest(), testRouteContext());
        expect(response.status).toBe(200);
      }
      const blocked = await handler(testRequest(), testRouteContext());
      expect(blocked.status).toBe(429);
      expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0);
      await expect(blocked.json()).resolves.toMatchObject({ error: { code: 'kernel.rate_limited' } });
    });
    it('keys by IP for by: "ip", so two different callers get independent buckets', async () => {
      vi.stubEnv('TRUSTED_IP_HEADER', 'cf-connecting-ip');
      try {
        const defineRoute = testRouteFactory({ rateLimiter: inMemoryRateLimiter() });
        const handler = defineRoute({
          access: 'public',
          rateLimit: { bucket: 'uploads', by: 'ip' },
          handle: async () => ({ ok: true }),
        });
        for (let i = 0; i < RATE_LIMITS.uploads.limit; i += 1) {
          const response = await handler(
            testRequest({ headers: { 'cf-connecting-ip': '1.1.1.1' } }),
            testRouteContext(),
          );
          expect(response.status).toBe(200);
        }
        const blocked = await handler(
          testRequest({ headers: { 'cf-connecting-ip': '1.1.1.1' } }),
          testRouteContext(),
        );
        expect(blocked.status).toBe(429);
        const otherCaller = await handler(
          testRequest({ headers: { 'cf-connecting-ip': '2.2.2.2' } }),
          testRouteContext(),
        );
        expect(otherCaller.status).toBe(200);
      } finally {
        vi.unstubAllEnvs();
      }
    });
  });
});
