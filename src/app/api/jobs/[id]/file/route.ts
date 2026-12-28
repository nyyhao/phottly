import type { NextRequest } from 'next/server';
import { endpoint, jobId, type JobContext } from '@/server/api';
import { serveFile } from '@/server/media';

export function GET(request: NextRequest, context: JobContext) {
  return endpoint(request, async (store) => serveFile(store, await jobId(context), request));
}
export const HEAD = GET;
