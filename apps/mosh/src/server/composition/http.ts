import { createHttpResolveActor } from '@/server/contexts/identity/interface/http/resolve-actor';
import { createRouteFactory } from '@/server/kernel/interface/http/route';
import { getApp, getPlatform } from './app';
export const defineRoute = createRouteFactory({
  get logger() {
    return getPlatform().logger;
  },
  resolveActor: (request) => createHttpResolveActor(getApp().identity.resolveActor)(request),
});
