import { NextResponse, type NextRequest } from 'next/server';
import { ZodError, z } from 'zod';
import { ServiceError } from '@phottly/saas/database';
import type { Library } from './store';
import { authorize } from './auth';
import { StudioError, safeMessage } from './errors';

type Result = Response | Promise<Response>;
export async function endpoint(
  request: NextRequest,
  ...route: [handler: (store: Library) => Result] | [handler: () => Result, publicRoute: true]
) {
  let response: Response;
  try {
    response = await (route.length === 2 ? route[0]() : route[0](authorize(request)));
  } catch (error) {
    const status =
      error instanceof StudioError || error instanceof ServiceError
        ? error.status
        : error instanceof ZodError
          ? 400
          : 500;
    const message =
      error instanceof ZodError
        ? 'Invalid request. Check your entries.'
        : error instanceof ServiceError
          ? error.message
          : safeMessage(error);
    response = NextResponse.json({ error: message }, { status });
  }
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  response.headers.set('Vary', 'Cookie');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  return response;
}
export type JobContext = { params: Promise<{ id: string }> };
export async function jobId(ctx: JobContext) {
  return z.uuid().parse((await ctx.params).id);
}
