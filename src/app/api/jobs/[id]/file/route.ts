import type { NextRequest } from 'next/server';
import { endpoint, jobId, type JobContext } from '@/server/api';
import { serveFile } from '@/server/media';
import { library } from '@/server/store';

export function GET(request: NextRequest, context: JobContext) {
  return endpoint(request, async () => serveFile(library(), await jobId(context), request));
}
export const HEAD = GET;
