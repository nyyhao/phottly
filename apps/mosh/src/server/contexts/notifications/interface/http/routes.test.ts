import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { createRouteFactory } from '@/server/kernel/interface/http/route';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { createNotificationsRoutes, type NotificationsRouteUseCases } from './routes';
const user: Extract<
  Actor,
  {
    kind: 'user';
  }
> = {
  kind: 'user',
  userId: '11111111-1111-4111-8111-111111111111' as UserId,
  isAdmin: false,
};
function request(url: string, init?: ConstructorParameters<typeof NextRequest>[1]) {
  return new NextRequest(new URL(url, 'http://localhost'), init);
}
function buildRoutes(
  actor: Extract<
    Actor,
    {
      kind: 'user';
    }
  > | null,
  overrides: Partial<NotificationsRouteUseCases> = {},
) {
  const defineRoute = createRouteFactory({ logger: recordingLogger(), resolveActor: async () => actor });
  const useCases: NotificationsRouteUseCases = {
    registerPushToken: vi.fn(async () => {}),
    unregisterPushTokens: vi.fn(async () => {}),
    setPushPreference: vi.fn(async () => {}),
    ...overrides,
  };
  return { routes: createNotificationsRoutes(defineRoute, () => useCases), useCases };
}
describe('POST /api/v1/push-tokens', () => {
  it('registers a token and answers 204', async () => {
    const { routes, useCases } = buildRoutes(user);
    const response = await routes.registerPushToken(
      request('/api/v1/push-tokens', {
        method: 'POST',
        body: JSON.stringify({ token: 'expo-token', platform: 'ios', deviceName: 'iPhone' }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(204);
    expect(useCases.registerPushToken).toHaveBeenCalledWith({
      actor: user,
      token: 'expo-token',
      platform: 'ios',
      deviceName: 'iPhone',
    });
  });
  it('rejects an unknown platform', async () => {
    const { routes } = buildRoutes(user);
    const response = await routes.registerPushToken(
      request('/api/v1/push-tokens', {
        method: 'POST',
        body: JSON.stringify({ token: 'x', platform: 'windows-phone', deviceName: null }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(400);
  });
});
describe('DELETE /api/v1/push-tokens', () => {
  it('splits a comma-separated ?tokens= into an array', async () => {
    const { routes, useCases } = buildRoutes(user);
    await routes.unregisterPushTokens(request('/api/v1/push-tokens?tokens=a,b, c', { method: 'DELETE' }), {
      params: Promise.resolve({}),
    });
    expect(useCases.unregisterPushTokens).toHaveBeenCalledWith({ actor: user, tokens: ['a', 'b', 'c'] });
  });
  it('omits tokens entirely when ?tokens= is absent, removing every device', async () => {
    const { routes, useCases } = buildRoutes(user);
    await routes.unregisterPushTokens(request('/api/v1/push-tokens', { method: 'DELETE' }), {
      params: Promise.resolve({}),
    });
    expect(useCases.unregisterPushTokens).toHaveBeenCalledWith({ actor: user, tokens: undefined });
  });
});
describe('PATCH /api/v1/me/push-preferences', () => {
  it('sets the run-finished preference and answers 204', async () => {
    const { routes, useCases } = buildRoutes(user);
    const response = await routes.setPushPreference(
      request('/api/v1/me/push-preferences', { method: 'PATCH', body: JSON.stringify({ runFinished: false }) }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(204);
    expect(useCases.setPushPreference).toHaveBeenCalledWith({ actor: user, runFinished: false });
  });
  it('refuses an anonymous caller with 401', async () => {
    const { routes } = buildRoutes(null);
    const response = await routes.setPushPreference(
      request('/api/v1/me/push-preferences', { method: 'PATCH', body: JSON.stringify({ runFinished: false }) }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(401);
  });
});
