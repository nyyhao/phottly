import { NextRequest } from 'next/server';
import type { Actor, Logger, LogFields } from '../../application/ports';
import type { RateLimiter } from '../../application/rate-limiter';
import { createRouteFactory, type RouteFactoryDependencies } from './route';
function silentLogger(): Logger {
  const noop = (_message: string, _fields?: LogFields) => {};
  return { debug: noop, info: noop, warn: noop, error: noop, child: () => silentLogger() };
}
export type TestRouteFactoryOptions = {
  readonly actor?: Extract<
    Actor,
    {
      kind: 'user';
    }
  > | null;
  readonly logger?: Logger;
  readonly rateLimiter?: RateLimiter;
};
export function testRouteFactory(options: TestRouteFactoryOptions = {}): ReturnType<typeof createRouteFactory> {
  const resolveActor: RouteFactoryDependencies['resolveActor'] = async () => options.actor ?? null;
  return createRouteFactory({
    logger: options.logger ?? silentLogger(),
    resolveActor,
    rateLimiter: options.rateLimiter,
  });
}
export type TestRequestInit = {
  readonly method?: string;
  readonly url?: string;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
};
export function testRequest(init: TestRequestInit = {}): NextRequest {
  const headers = new Headers(init.headers ?? {});
  const body = init.body === undefined ? undefined : JSON.stringify(init.body);
  if (body !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json');
  return new NextRequest(new URL(init.url ?? 'http://localhost/api/v1/test'), {
    method: init.method ?? 'GET',
    headers,
    body,
  });
}
export function testRouteContext(params: Record<string, string | string[]> = {}): {
  params: Promise<Record<string, string | string[]>>;
} {
  return { params: Promise.resolve(params) };
}
