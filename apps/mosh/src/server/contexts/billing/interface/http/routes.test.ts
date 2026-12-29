import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { AppError } from '@/server/kernel/domain/errors';
import { createRouteFactory } from '@/server/kernel/interface/http/route';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import { createBillingRoutes, type BillingRouteUseCases } from './routes';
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
const admin: Extract<
  Actor,
  {
    kind: 'user';
  }
> = { ...user, isAdmin: true };
const now = new Date('2026-01-01T00:00:00.000Z');
const compSubscription = {
  id: '33333333-3333-4333-8333-333333333333',
  userId: user.userId,
  provider: 'manual' as const,
  providerSubscriptionId: null,
  providerCustomerId: null,
  providerProductId: null,
  grantedBy: admin.userId,
  store: null,
  planTier: 'maison' as const,
  billingCycle: 'yearly' as const,
  monthlyCredits: 140000,
  status: 'active' as const,
  currentPeriodStart: new Date('2026-01-01T00:00:00.000Z'),
  currentPeriodEnd: new Date('2027-01-01T00:00:00.000Z'),
  cancelAtPeriodEnd: false,
  canceledAt: null,
  environment: 'production' as const,
  originalTransactionId: null,
  createdAt: now,
  updatedAt: now,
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
  overrides: Partial<BillingRouteUseCases> = {},
) {
  const defineRoute = createRouteFactory({ logger: recordingLogger(), resolveActor: async () => actor });
  const useCases: BillingRouteUseCases = {
    getPlanCatalog: vi.fn(async () => ({ plans: [], winback: null })),
    listCreditPacks: vi.fn(async () => []),
    getSubscriptionSummary: vi.fn(async () => ({ hasActiveSubscription: false as const })),
    startCheckout: vi.fn(async () => ({ redirectUrl: 'https://checkout.stripe.com/session' })),
    openBillingPortal: vi.fn(async () => ({ url: 'https://billing.stripe.com/portal' })),
    adminGrantCompSubscription: vi.fn(async () => compSubscription),
    handleStripeEvent: vi.fn(async () => ({ handled: true, duplicate: false })),
    handleRevenueCatEvent: vi.fn(async () => ({ handled: true, duplicate: false })),
    ...overrides,
  };
  return { routes: createBillingRoutes(defineRoute, () => useCases), useCases };
}
describe('GET /api/v1/billing/subscription', () => {
  it('maps an active subscription, converting dates to ISO strings', async () => {
    const summary = {
      hasActiveSubscription: true as const,
      planTier: 'atelier' as const,
      billingCycle: 'monthly' as const,
      monthlyCredits: 30000,
      status: 'active' as const,
      currentPeriodEnd: now,
      cancelAtPeriodEnd: false,
      provider: 'stripe' as const,
    };
    const { routes, useCases } = buildRoutes(user, { getSubscriptionSummary: vi.fn(async () => summary) });
    const response = await routes.getSubscriptionSummary(request('/api/v1/billing/subscription'), {
      params: Promise.resolve({}),
    });
    expect(await response.json()).toEqual({ ...summary, currentPeriodEnd: now.toISOString() });
    expect(useCases.getSubscriptionSummary).toHaveBeenCalledWith(user, undefined);
  });
  it('forwards an admin ?userId= override', async () => {
    const targetId = '22222222-2222-4222-8222-222222222222';
    const { routes, useCases } = buildRoutes(user);
    await routes.getSubscriptionSummary(request(`/api/v1/billing/subscription?userId=${targetId}`), {
      params: Promise.resolve({}),
    });
    expect(useCases.getSubscriptionSummary).toHaveBeenCalledWith(user, targetId);
  });
});
describe('POST /api/v1/billing/checkout-sessions', () => {
  it('accepts a same-site successPath/cancelPath and forwards the parsed body', async () => {
    const { routes, useCases } = buildRoutes(user);
    const response = await routes.startCheckout(
      request('/api/v1/billing/checkout-sessions', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'credit_pack',
          packId: 'credits-1000',
          successPath: '/app/billing',
          cancelPath: '/app/billing',
        }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ redirectUrl: 'https://checkout.stripe.com/session' });
    expect(useCases.startCheckout).toHaveBeenCalledWith(
      user,
      {
        kind: 'credit_pack',
        packId: 'credits-1000',
        successPath: '/app/billing',
        cancelPath: '/app/billing',
      },
      { idempotencyKey: undefined },
    );
  });
  it('forwards the Idempotency-Key header as options', async () => {
    const { routes, useCases } = buildRoutes(user);
    const response = await routes.startCheckout(
      request('/api/v1/billing/checkout-sessions', {
        method: 'POST',
        headers: { 'idempotency-key': 'checkout-attempt-1' },
        body: JSON.stringify({
          kind: 'subscription',
          planTier: 'studio',
          billingCycle: 'monthly',
          successPath: '/app/billing',
          cancelPath: '/app/billing',
        }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(200);
    expect(useCases.startCheckout).toHaveBeenCalledWith(user, expect.objectContaining({ kind: 'subscription' }), {
      idempotencyKey: 'checkout-attempt-1',
    });
  });
  it('rejects a protocol-relative "path" (open-redirect attempt) with the error envelope', async () => {
    const { routes } = buildRoutes(user);
    const response = await routes.startCheckout(
      request('/api/v1/billing/checkout-sessions', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'credit_pack',
          packId: 'credits-1000',
          successPath: '//evil.example.com',
          cancelPath: '/app/billing',
        }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'kernel.invalid_body' } });
  });
  it('maps billing.already_subscribed (payment_required is not involved here) to its AppError status', async () => {
    const startCheckout = vi.fn(async () => {
      throw new AppError('invalid', 'billing.already_subscribed', 'You already have an active subscription.');
    });
    const { routes } = buildRoutes(user, { startCheckout });
    const response = await routes.startCheckout(
      request('/api/v1/billing/checkout-sessions', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'subscription',
          planTier: 'studio',
          billingCycle: 'monthly',
          successPath: '/a',
          cancelPath: '/b',
        }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'billing.already_subscribed' } });
  });
});
describe('POST /api/v1/admin/users/:id/comp-subscriptions', () => {
  const targetId = '22222222-2222-4222-8222-222222222222';
  it('passes the target user and body fields to the use case, defaulting periodStart to now', async () => {
    const { routes, useCases } = buildRoutes(admin);
    const response = await routes.grantCompSubscription(
      request(`/api/v1/admin/users/${targetId}/comp-subscriptions`, {
        method: 'POST',
        body: JSON.stringify({
          planTier: 'maison',
          billingCycle: 'yearly',
          periodEnd: '2027-01-01T00:00:00.000Z',
        }),
      }),
      { params: Promise.resolve({ id: targetId }) },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      subscriptionId: compSubscription.id,
      planTier: 'maison',
      billingCycle: 'yearly',
      status: 'active',
      currentPeriodStart: compSubscription.currentPeriodStart.toISOString(),
      currentPeriodEnd: compSubscription.currentPeriodEnd.toISOString(),
    });
    expect(useCases.adminGrantCompSubscription).toHaveBeenCalledWith(admin, {
      userId: targetId,
      planTier: 'maison',
      billingCycle: 'yearly',
      periodStart: expect.any(Date),
      periodEnd: new Date('2027-01-01T00:00:00.000Z'),
    });
  });
  it('honours an explicit periodStart', async () => {
    const { routes, useCases } = buildRoutes(admin);
    await routes.grantCompSubscription(
      request(`/api/v1/admin/users/${targetId}/comp-subscriptions`, {
        method: 'POST',
        body: JSON.stringify({
          planTier: 'studio',
          billingCycle: 'monthly',
          periodStart: '2026-02-01T00:00:00.000Z',
          periodEnd: '2026-05-01T00:00:00.000Z',
        }),
      }),
      { params: Promise.resolve({ id: targetId }) },
    );
    expect(useCases.adminGrantCompSubscription).toHaveBeenCalledWith(
      admin,
      expect.objectContaining({ periodStart: new Date('2026-02-01T00:00:00.000Z') }),
    );
  });
  it('is admin-only', async () => {
    const { routes, useCases } = buildRoutes(user);
    const response = await routes.grantCompSubscription(
      request(`/api/v1/admin/users/${targetId}/comp-subscriptions`, {
        method: 'POST',
        body: JSON.stringify({
          planTier: 'maison',
          billingCycle: 'yearly',
          periodEnd: '2027-01-01T00:00:00.000Z',
        }),
      }),
      { params: Promise.resolve({ id: targetId }) },
    );
    expect(response.status).toBe(403);
    expect(useCases.adminGrantCompSubscription).not.toHaveBeenCalled();
  });
});
describe('POST /api/v1/webhooks/stripe', () => {
  it('is public, passes the exact raw bytes and the stripe-signature header, and answers 200', async () => {
    const rawBody = '{"id":"evt_123",  "type":"checkout.session.completed"}';
    const { routes, useCases } = buildRoutes(null);
    const response = await routes.handleStripeWebhook(
      request('/api/v1/webhooks/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': 't=1,v1=abc' },
        body: rawBody,
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ handled: true, duplicate: false });
    expect(useCases.handleStripeEvent).toHaveBeenCalledWith(rawBody, 't=1,v1=abc');
  });
  it('answers 200 for a duplicate delivery', async () => {
    const { routes } = buildRoutes(null, {
      handleStripeEvent: vi.fn(async () => ({ handled: false, duplicate: true })),
    });
    const response = await routes.handleStripeWebhook(
      request('/api/v1/webhooks/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': 't=1,v1=abc' },
        body: '{}',
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ handled: false, duplicate: true });
  });
  it('answers a non-2xx (retryable) when the signature does not verify', async () => {
    const handleStripeEvent = vi.fn(async () => {
      throw new AppError(
        'unauthenticated',
        'billing.invalid_webhook_signature',
        'Invalid stripe webhook signature.',
      );
    });
    const { routes } = buildRoutes(null, { handleStripeEvent });
    const response = await routes.handleStripeWebhook(
      request('/api/v1/webhooks/stripe', { method: 'POST', headers: { 'stripe-signature': 'bad' }, body: '{}' }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: 'billing.invalid_webhook_signature' } });
  });
});
describe('POST /api/v1/webhooks/revenuecat', () => {
  it('passes the exact raw bytes and the Authorization header', async () => {
    const rawBody = '{"event":{"id":"evt_1","type":"INITIAL_PURCHASE"}}';
    const { routes, useCases } = buildRoutes(null);
    const response = await routes.handleRevenueCatWebhook(
      request('/api/v1/webhooks/revenuecat', {
        method: 'POST',
        headers: { authorization: 'Bearer shared-secret' },
        body: rawBody,
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(200);
    expect(useCases.handleRevenueCatEvent).toHaveBeenCalledWith(rawBody, 'Bearer shared-secret');
  });
});
