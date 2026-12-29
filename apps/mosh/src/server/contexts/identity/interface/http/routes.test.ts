import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import { createRouteFactory } from '@/server/kernel/interface/http/route';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { createIdentityRoutes } from './routes';
const admin: Extract<
  Actor,
  {
    kind: 'user';
  }
> = {
  kind: 'user',
  userId: '11111111-1111-4111-8111-111111111111' as UserId,
  isAdmin: true,
};
const member: Extract<
  Actor,
  {
    kind: 'user';
  }
> = { ...admin, isAdmin: false };
const targetId = '22222222-2222-4222-8222-222222222222';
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
  setRole = vi.fn(async () => {}),
) {
  const defineRoute = createRouteFactory({ logger: recordingLogger(), resolveActor: async () => actor });
  return { routes: createIdentityRoutes(defineRoute, () => ({ setRole })), setRole };
}
describe('POST /api/v1/admin/users/:id/role', () => {
  it('sets the role and echoes it back', async () => {
    const { routes, setRole } = buildRoutes(admin);
    const response = await routes.setRole(
      request(`/api/v1/admin/users/${targetId}/role`, { method: 'POST', body: JSON.stringify({ role: 'admin' }) }),
      { params: Promise.resolve({ id: targetId }) },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ userId: targetId, role: 'admin' });
    expect(setRole).toHaveBeenCalledWith({ actor: admin, targetUserId: targetId, role: 'admin' });
  });
  it('refuses a non-admin caller with 403', async () => {
    const { routes } = buildRoutes(member);
    const response = await routes.setRole(
      request(`/api/v1/admin/users/${targetId}/role`, { method: 'POST', body: JSON.stringify({ role: 'admin' }) }),
      { params: Promise.resolve({ id: targetId }) },
    );
    expect(response.status).toBe(403);
  });
  it('refuses an anonymous caller with 401', async () => {
    const { routes } = buildRoutes(null);
    const response = await routes.setRole(
      request(`/api/v1/admin/users/${targetId}/role`, { method: 'POST', body: JSON.stringify({ role: 'admin' }) }),
      { params: Promise.resolve({ id: targetId }) },
    );
    expect(response.status).toBe(401);
  });
  it('rejects a role outside the enum with the error envelope', async () => {
    const { routes } = buildRoutes(admin);
    const response = await routes.setRole(
      request(`/api/v1/admin/users/${targetId}/role`, {
        method: 'POST',
        body: JSON.stringify({ role: 'superadmin' }),
      }),
      { params: Promise.resolve({ id: targetId }) },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'kernel.invalid_body' } });
  });
  it('maps a domain refusal (self role-change) to its AppError status', async () => {
    const setRole = vi.fn(async () => {
      throw new AppError('forbidden', 'identity.cannot_change_own_role', "An admin can't change their own role.");
    });
    const { routes } = buildRoutes(admin, setRole);
    const response = await routes.setRole(
      request(`/api/v1/admin/users/${admin.userId}/role`, {
        method: 'POST',
        body: JSON.stringify({ role: 'member' }),
      }),
      { params: Promise.resolve({ id: admin.userId }) },
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: 'identity.cannot_change_own_role' } });
  });
});
