import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE_NAME } from '@/server/contexts/identity/interface/http/resolve-actor';
import type { Actor } from '@/server/kernel/application/ports';
import { getApp } from './app';
export type ServerActor = Extract<
  Actor,
  {
    kind: 'user';
  }
>;
export type ResolveServerActorDeps = {
  readonly resolveActor: (
    credentials: {
      accessToken: string;
    } | null,
  ) => Promise<ServerActor | null>;
  readonly getAccessToken: () => Promise<string | null>;
};
export async function resolveServerActor(deps: ResolveServerActorDeps): Promise<ServerActor | null> {
  const accessToken = await deps.getAccessToken();
  if (!accessToken) return null;
  return deps.resolveActor({ accessToken });
}
export async function getServerActor(): Promise<ServerActor | null> {
  return resolveServerActor({
    resolveActor: (credentials) => getApp().identity.resolveActor(credentials),
    getAccessToken: async () => (await cookies()).get(SESSION_COOKIE_NAME)?.value ?? null,
  });
}
export async function requireUser(signInPath = '/sign-in'): Promise<ServerActor> {
  const actor = await getServerActor();
  if (!actor) redirect(signInPath);
  return actor;
}
