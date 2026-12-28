import { NextResponse, type NextRequest } from 'next/server';
import { ZodError, z } from 'zod';
import { authorize } from './auth';
import { StudioError, safeMessage } from './errors';

export async function endpoint(
  request: NextRequest,
  handler: () => Response | Promise<Response>,
  sessionRoute = false,
) {
  let response: Response;
  try {
    if (!sessionRoute) authorize(request);
    response = await handler();
  } catch (error) {
    const status = error instanceof StudioError ? error.status : error instanceof ZodError ? 400 : 500;
    const message =
      error instanceof ZodError ? 'Invalid request. Check the generation settings.' : safeMessage(error);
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
