import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { LedgerEntryId, UserId } from '@/server/kernel/domain/brand';
import { createRouteFactory } from '@/server/kernel/interface/http/route';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { createCreditsRoutes, type CreditsRouteUseCases } from './routes';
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
const now = new Date('2026-01-01T00:00:00.000Z');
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
  overrides: Partial<CreditsRouteUseCases> = {},
) {
  const defineRoute = createRouteFactory({ logger: recordingLogger(), resolveActor: async () => actor });
  const useCases: CreditsRouteUseCases = {
    getBalance: vi.fn(async () => 100),
    listLedger: vi.fn(async () => ({ items: [], nextCursor: null })),
    adjust: vi.fn(async () => ({ entryId: 'e1' as never, balance: 150 })),
    ...overrides,
  };
  return { routes: createCreditsRoutes(defineRoute, () => useCases), useCases };
}
describe('GET /api/v1/credits/balance', () => {
  it('answers the caller’s own balance', async () => {
    const { routes, useCases } = buildRoutes(member);
    const response = await routes.getBalance(request('/api/v1/credits/balance'), { params: Promise.resolve({}) });
    expect(await response.json()).toEqual({ balance: 100 });
    expect(useCases.getBalance).toHaveBeenCalledWith(member, undefined);
  });
});
describe('GET /api/v1/credits/ledger', () => {
  it('maps a page of entries, converting createdAt to an ISO string', async () => {
    const entry = {
      id: 'l1' as LedgerEntryId,
      userId: member.userId,
      delta: -50,
      balanceAfter: 50,
      reason: 'generation_charge' as const,
      reference: { type: 'run' as const, id: 'r1' },
      idempotencyKey: 'k1',
      note: null,
      actorUserId: null,
      createdAt: now,
    };
    const { routes, useCases } = buildRoutes(member, {
      listLedger: vi.fn(async () => ({ items: [entry], nextCursor: 'cursor-2' })),
    });
    const response = await routes.getLedger(request('/api/v1/credits/ledger?limit=10'), {
      params: Promise.resolve({}),
    });
    expect(await response.json()).toEqual({
      items: [{ ...entry, createdAt: now.toISOString() }],
      nextCursor: 'cursor-2',
    });
    expect(useCases.listLedger).toHaveBeenCalledWith(member, { userId: undefined, cursor: undefined, limit: 10 });
  });
  it('defaults the page limit to 30 and rejects an out-of-range limit', async () => {
    const { routes } = buildRoutes(member);
    const oversized = await routes.getLedger(request('/api/v1/credits/ledger?limit=1000'), {
      params: Promise.resolve({}),
    });
    expect(oversized.status).toBe(400);
    expect(await oversized.json()).toMatchObject({ error: { code: 'kernel.invalid_query' } });
  });
});
describe('POST /api/v1/admin/users/:id/credit-adjustments', () => {
  it('requires admin access', async () => {
    const { routes } = buildRoutes(member);
    const response = await routes.adjust(
      request(`/api/v1/admin/users/${targetId}/credit-adjustments`, {
        method: 'POST',
        headers: { 'idempotency-key': 'k1' },
        body: JSON.stringify({ delta: 100, note: 'goodwill credit' }),
      }),
      { params: Promise.resolve({ id: targetId }) },
    );
    expect(response.status).toBe(403);
  });
  it('requires the Idempotency-Key header even for an admin', async () => {
    const { routes, useCases } = buildRoutes(admin);
    const response = await routes.adjust(
      request(`/api/v1/admin/users/${targetId}/credit-adjustments`, {
        method: 'POST',
        body: JSON.stringify({ delta: 100, note: 'goodwill credit' }),
      }),
      { params: Promise.resolve({ id: targetId }) },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'kernel.missing_idempotency_key' } });
    expect(useCases.adjust).not.toHaveBeenCalled();
  });
  it('forwards the header as idempotencyKey alongside the target id, delta and note', async () => {
    const { routes, useCases } = buildRoutes(admin);
    const response = await routes.adjust(
      request(`/api/v1/admin/users/${targetId}/credit-adjustments`, {
        method: 'POST',
        headers: { 'Idempotency-Key': 'support-ticket-42' },
        body: JSON.stringify({ delta: -25, note: 'chargeback correction' }),
      }),
      { params: Promise.resolve({ id: targetId }) },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ entryId: 'e1', balance: 150 });
    expect(useCases.adjust).toHaveBeenCalledWith(admin, {
      userId: targetId,
      delta: -25,
      note: 'chargeback correction',
      idempotencyKey: 'support-ticket-42',
    });
  });
  it('rejects a zero delta with the error envelope', async () => {
    const { routes } = buildRoutes(admin);
    const response = await routes.adjust(
      request(`/api/v1/admin/users/${targetId}/credit-adjustments`, {
        method: 'POST',
        headers: { 'idempotency-key': 'k1' },
        body: JSON.stringify({ delta: 0, note: 'no-op' }),
      }),
      { params: Promise.resolve({ id: targetId }) },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'kernel.invalid_body' } });
  });
});
