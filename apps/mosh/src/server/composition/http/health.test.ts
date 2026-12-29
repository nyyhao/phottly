import { describe, expect, it } from 'vitest';
import { testRequest, testRouteContext, testRouteFactory } from '@/server/kernel/interface/http/testing';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import { createHealthRoutes } from './health';
function fakeDb(
  options: {
    fails?: boolean;
    hangs?: boolean;
  } = {},
): Database {
  return {
    execute: async () => {
      if (options.hangs) return new Promise(() => {});
      if (options.fails) throw new Error('connection refused');
      return { rows: [] };
    },
  } as unknown as Database;
}
describe('createHealthRoutes', () => {
  it('reports healthy with 200 when the database answers', async () => {
    const routes = createHealthRoutes(testRouteFactory(), () => fakeDb());
    const response = await routes.check(testRequest(), testRouteContext());
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ status: 'healthy', checks: { database: 'healthy', queue: 'healthy' } });
  });
  it('reports degraded with 503 when the database is unreachable', async () => {
    const routes = createHealthRoutes(testRouteFactory(), () => fakeDb({ fails: true }));
    const response = await routes.check(testRequest(), testRouteContext());
    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body).toMatchObject({ status: 'degraded', checks: { database: 'unreachable', queue: 'unreachable' } });
  });
  it('never leaks the failure reason into the response body', async () => {
    const routes = createHealthRoutes(testRouteFactory(), () => fakeDb({ fails: true }));
    const response = await routes.check(testRequest(), testRouteContext());
    const text = await response.text();
    expect(text).not.toContain('connection refused');
  });
  it('times out a hung database query rather than hanging the request', async () => {
    const routes = createHealthRoutes(testRouteFactory(), () => fakeDb({ hangs: true }));
    const response = await routes.check(testRequest(), testRouteContext());
    expect(response.status).toBe(503);
  }, 5000);
});
