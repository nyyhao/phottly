import { after, type NextRequest } from 'next/server';
import { z } from 'zod';
import { endpoint } from '@/server/api';
import { credential } from '@/server/auth';
import { generate, parseBatch } from '@/server/generation';
import { library } from '@/server/store';

export function GET(request: NextRequest) {
  return endpoint(request, () => {
    const before = request.nextUrl.searchParams.get('before');
    return Response.json(
      library().list(before ? z.coerce.number().int().positive().parse(before) : undefined),
    );
  });
}
export function POST(request: NextRequest) {
  return endpoint(request, async () => {
    const input = await parseBatch(request);
    const { key, keySource } = credential(request, input.settings.provider);
    const jobs = await generate(
      { store: library(), client: { key, fetch }, schedule: after },
      input,
      keySource,
    );
    return Response.json({ jobs }, { status: 202 });
  });
}
