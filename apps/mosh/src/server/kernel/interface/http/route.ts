import { randomUUID } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { z, type ZodType } from 'zod';
import type { Actor, Logger } from '../../application/ports';
import type { RateLimiter } from '../../application/rate-limiter';
import { AppError, isAppError, type AppErrorKind } from '../../domain/errors';
import { resolveClientIp } from './client-ip';
import { RATE_LIMITS, type RateLimitBucket } from './rate-limits';
export type Access = 'public' | 'user' | 'admin';
export type RouteContext<Params, Query, Body, A extends Access> = {
  request: NextRequest;
  requestId: string;
  logger: Logger;
  actor: A extends 'public'
    ? Actor | null
    : Extract<
        Actor,
        {
          kind: 'user';
        }
      >;
  params: Params;
  query: Query;
  body: Body;
};
type RouteDefinition<Params, Query, Body, Result, A extends Access> = {
  access: A;
  params?: ZodType<Params>;
  query?: ZodType<Query>;
  body?: ZodType<Body>;
  successStatus?: number;
  rateLimit?: {
    bucket: RateLimitBucket;
    by: 'user' | 'ip';
  };
  handle: (context: RouteContext<Params, Query, Body, A>) => Promise<Result | Response>;
};
export type RouteFactoryDependencies = {
  logger: Logger;
  resolveActor: (request: NextRequest) => Promise<Extract<
    Actor,
    {
      kind: 'user';
    }
  > | null>;
  rateLimiter?: RateLimiter;
};
type NextRouteContext = {
  params: Promise<Record<string, string | string[]>>;
};
const REQUEST_ID_PATTERN = /^[A-Za-z0-9_.-]{1,128}$/;
function requestIdFrom(request: NextRequest): string {
  const incoming = request.headers.get('x-request-id');
  return incoming !== null && REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID();
}
const STATUS_BY_KIND: Record<AppErrorKind, number> = {
  invalid: 400,
  unauthenticated: 401,
  payment_required: 402,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  internal: 500,
  unavailable: 503,
};
export function createRouteFactory(dependencies: RouteFactoryDependencies) {
  return function defineRoute<
    Params = undefined,
    Query = undefined,
    Body = undefined,
    Result = unknown,
    A extends Access = Access,
  >(definition: RouteDefinition<Params, Query, Body, Result, A>) {
    return async (request: NextRequest, nextContext: NextRouteContext): Promise<Response> => {
      const requestId = requestIdFrom(request);
      const logger = dependencies.logger.child({
        requestId,
        method: request.method,
        path: request.nextUrl.pathname,
      });
      try {
        const actor = await dependencies.resolveActor(request);
        if (definition.access !== 'public' && !actor) {
          throw new AppError('unauthenticated', 'kernel.unauthenticated', 'Sign in to continue.');
        }
        if (definition.access === 'admin' && !actor?.isAdmin) {
          throw new AppError('forbidden', 'kernel.admin_only', 'This action needs an admin account.');
        }
        if (definition.rateLimit && dependencies.rateLimiter) {
          await enforceRateLimit(dependencies.rateLimiter, definition.rateLimit, actor, request);
        }
        const params = parse(definition.params, await nextContext.params, 'params');
        const query = parse(definition.query, Object.fromEntries(request.nextUrl.searchParams), 'query');
        const body = definition.body ? parse(definition.body, await readJson(request), 'body') : undefined;
        const result = await definition.handle({
          request,
          requestId,
          logger,
          actor: actor as RouteContext<Params, Query, Body, A>['actor'],
          params: params as Params,
          query: query as Query,
          body: body as Body,
        });
        if (result instanceof Response) return withRequestId(result, requestId);
        if (result === undefined) return withRequestId(new Response(null, { status: 204 }), requestId);
        return withRequestId(Response.json(result, { status: definition.successStatus ?? 200 }), requestId);
      } catch (error) {
        return errorResponse(error, requestId, logger);
      }
    };
  };
}
async function enforceRateLimit(
  rateLimiter: RateLimiter,
  rateLimit: {
    bucket: RateLimitBucket;
    by: 'user' | 'ip';
  },
  actor: Extract<
    Actor,
    {
      kind: 'user';
    }
  > | null,
  request: NextRequest,
): Promise<void> {
  const { bucket, by } = rateLimit;
  let key: string;
  if (by === 'user') {
    if (!actor)
      throw new Error(`rateLimit bucket "${bucket}" is by: 'user' but this route has no authenticated actor`);
    key = `user:${actor.userId}`;
  } else {
    key = `ip:${resolveClientIp(request) ?? 'unknown'}`;
  }
  const decision = await rateLimiter.consume(bucket, key, RATE_LIMITS[bucket]);
  if (!decision.allowed) {
    throw new AppError('rate_limited', 'kernel.rate_limited', 'Too many requests. Try again shortly.', {
      details: { retryAfterSeconds: decision.retryAfterSeconds },
    });
  }
}
function parse<T>(
  schema: ZodType<T> | undefined,
  input: unknown,
  part: 'params' | 'query' | 'body',
): T | undefined {
  if (!schema) return undefined;
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  throw new AppError('invalid', `kernel.invalid_${part}`, 'Some of the information sent was not valid.', {
    details: { issues: z.treeifyError(parsed.error) },
  });
}
async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch (cause) {
    throw new AppError('invalid', 'kernel.invalid_json', 'The request body must be JSON.', { cause });
  }
}
function withRequestId(response: Response, requestId: string): Response {
  const headers = new Headers(response.headers);
  headers.set('x-request-id', requestId);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
function errorResponse(error: unknown, requestId: string, logger: Logger): Response {
  if (isAppError(error)) {
    const status = STATUS_BY_KIND[error.kind];
    if (status >= 500) logger.error('Request failed', { code: error.code, error });
    else logger.info('Request refused', { code: error.code, kind: error.kind });
    const response = Response.json(
      { error: { code: error.code, message: error.message, details: error.details } },
      { status },
    );
    if (error.kind === 'rate_limited') {
      const retryAfterSeconds = error.details?.retryAfterSeconds;
      response.headers.set(
        'Retry-After',
        String(typeof retryAfterSeconds === 'number' ? Math.max(0, Math.ceil(retryAfterSeconds)) : 60),
      );
    }
    return withRequestId(response, requestId);
  }
  logger.error('Unhandled error', { error });
  return withRequestId(
    Response.json(
      { error: { code: 'kernel.internal', message: 'Something went wrong on our side. Try again in a moment.' } },
      { status: 500 },
    ),
    requestId,
  );
}
