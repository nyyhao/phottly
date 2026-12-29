import type { NextRequest } from 'next/server';
import type { Actor } from '@/server/kernel/application/ports';
import type { RouteFactoryDependencies } from '@/server/kernel/interface/http/route';
import type { makeResolveActor, SessionCredentials } from '../../application/resolve-actor';
export const SESSION_COOKIE_NAME = 'phottly_session';
export function createHttpResolveActor(
  resolveActor: ReturnType<typeof makeResolveActor>,
): RouteFactoryDependencies['resolveActor'] {
  return async (
    request: NextRequest,
  ): Promise<Extract<
    Actor,
    {
      kind: 'user';
    }
  > | null> => resolveActor(extractCredentials(request));
}
function extractCredentials(request: NextRequest): SessionCredentials {
  const authorization = request.headers.get('authorization');
  if (authorization?.startsWith('Bearer ')) {
    const accessToken = authorization.slice('Bearer '.length).trim();
    if (accessToken) return { accessToken };
  }
  const cookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  return cookie ? { accessToken: cookie } : null;
}
