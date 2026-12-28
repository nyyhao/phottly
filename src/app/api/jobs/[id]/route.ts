import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { endpoint, jobId, type JobContext } from '@/server/api';
import { credential } from '@/server/auth';
import { jsonBody } from '@/server/bytes';
import { refresh } from '@/server/generation';
import { removeFiles } from '@/server/media';
import { library } from '@/server/store';

export function POST(request: NextRequest, context: JobContext) {
  return endpoint(request, async () => {
    const store = library();
    const job = store.get(await jobId(context));
    if (job.state !== 'running') return Response.json(job);
    const { key } = credential(request, job.settings.provider, job.keySource);
    return Response.json(await refresh({ store, client: { key, fetch } }, job));
  });
}
export function PATCH(request: NextRequest, context: JobContext) {
  return endpoint(request, async () => {
    const { favorite } = z.strictObject({ favorite: z.boolean() }).parse(await jsonBody(request));
    return Response.json(library().favorite(await jobId(context), favorite));
  });
}
export function DELETE(request: NextRequest, context: JobContext) {
  return endpoint(request, async () => {
    const id = await jobId(context);
    const store = library();
    store.forget(id);
    await removeFiles(store, id);
    return new Response(null, { status: 204 });
  });
}
