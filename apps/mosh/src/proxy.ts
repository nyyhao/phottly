import type { NextRequest } from 'next/server';
import { sessionProxy } from '@/server/composition/http/session-proxy';
export async function proxy(request: NextRequest) {
  return sessionProxy(request);
}
export const config = { matcher: ['/((?!api/|static/|workers/|.*\\..*|_next/).*)'] };
