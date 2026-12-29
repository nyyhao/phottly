import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { createRouteFactory } from '@/server/kernel/interface/http/route';
import { recordingLogger } from '@/server/kernel/testing/fakes';
import type { AccountSummary } from '../../application/get-account-summary';
import { createAccountsRoutes, type AccountsRouteUseCases } from './routes';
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
const now = new Date('2026-01-01T00:00:00.000Z');
const baseSummary: AccountSummary = {
  userId: user.userId,
  audience: 'woman',
  audienceSetAt: now,
  onboarded: true,
  onboardedAt: now,
  consents: {
    terms: { decision: 'granted', version: '1.0', providers: [], dataCategories: [], decidedAt: now },
    ai_data_processing: {
      decision: 'never_decided',
      version: null,
      providers: [],
      dataCategories: [],
      decidedAt: null,
    },
  },
  age: { method: 'birth_date', birthDateOnFile: true, verifiedAt: now, meetsMinimumAge: true },
  preferences: {
    emailGenerationComplete: true,
    productUpdates: false,
    saveUploadedSelfies: true,
    defaultAspectRatio: '3:4',
    haptics: true,
    reduceMotion: false,
    hideFailedGenerations: false,
    studioTourSeenAt: null,
  },
  teaser: { claimed: false, claimedAt: null, runId: null },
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
  overrides: Partial<AccountsRouteUseCases> = {},
) {
  const defineRoute = createRouteFactory({ logger: recordingLogger(), resolveActor: async () => actor });
  const useCases: AccountsRouteUseCases = {
    getAccountSummary: vi.fn(async () => baseSummary),
    setAudience: vi.fn(async () => {}),
    completeOnboarding: vi.fn(async () => now),
    recordConsent: vi.fn(),
    revokeConsent: vi.fn(),
    verifyAge: vi.fn(),
    updatePreferences: vi.fn(),
    exportAccountData: vi.fn(),
    requestAccountDeletion: vi.fn(),
    ...overrides,
  };
  return { routes: createAccountsRoutes(defineRoute, () => useCases), useCases };
}
describe('PATCH /api/v1/me/profile', () => {
  it('sets the audience, completes onboarding, and returns the refreshed profile', async () => {
    const { routes, useCases } = buildRoutes(user);
    const response = await routes.patchProfile(
      request('/api/v1/me/profile', {
        method: 'PATCH',
        body: JSON.stringify({ audience: 'couple', completeOnboarding: true }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(200);
    expect(useCases.setAudience).toHaveBeenCalledWith(user, { audience: 'couple' });
    expect(useCases.completeOnboarding).toHaveBeenCalledWith(user);
    expect(await response.json()).toEqual({
      audience: 'woman',
      audienceSetAt: now.toISOString(),
      onboarded: true,
      onboardedAt: now.toISOString(),
    });
  });
  it('rejects an empty body with the error envelope', async () => {
    const { routes } = buildRoutes(user);
    const response = await routes.patchProfile(
      request('/api/v1/me/profile', { method: 'PATCH', body: JSON.stringify({}) }),
      {
        params: Promise.resolve({}),
      },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'kernel.invalid_body' } });
  });
  it('refuses an anonymous caller with 401', async () => {
    const { routes } = buildRoutes(null);
    const response = await routes.patchProfile(
      request('/api/v1/me/profile', { method: 'PATCH', body: JSON.stringify({ audience: 'man' }) }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(401);
  });
});
describe('GET/POST /api/v1/me/consents', () => {
  it('reads both consent kinds from the account summary', async () => {
    const { routes } = buildRoutes(user);
    const response = await routes.getConsents(request('/api/v1/me/consents'), { params: Promise.resolve({}) });
    expect(await response.json()).toEqual({
      terms: {
        decision: 'granted',
        version: '1.0',
        providers: [],
        dataCategories: [],
        decidedAt: now.toISOString(),
      },
      ai_data_processing: {
        decision: 'never_decided',
        version: null,
        providers: [],
        dataCategories: [],
        decidedAt: null,
      },
    });
  });
  it('routes a "granted" decision to recordConsent', async () => {
    const record = {
      id: 'c1',
      userId: user.userId,
      kind: 'terms' as const,
      decision: 'granted' as const,
      version: '2.0',
      providers: [],
      dataCategories: [],
      source: 'legal_consent_route' as const,
      decidedAt: now,
    };
    const { routes, useCases } = buildRoutes(user, { recordConsent: vi.fn(async () => record) });
    const response = await routes.postConsent(
      request('/api/v1/me/consents', {
        method: 'POST',
        body: JSON.stringify({
          decision: 'granted',
          kind: 'terms',
          version: '2.0',
          providers: [],
          dataCategories: [],
          source: 'legal_consent_route',
        }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(201);
    expect(useCases.recordConsent).toHaveBeenCalledWith(user, {
      kind: 'terms',
      version: '2.0',
      providers: [],
      dataCategories: [],
      source: 'legal_consent_route',
    });
    expect(await response.json()).toMatchObject({ id: 'c1', decision: 'granted' });
  });
  it('routes a "revoked" decision to revokeConsent, without version/providers/dataCategories', async () => {
    const record = {
      id: 'c2',
      userId: user.userId,
      kind: 'ai_data_processing' as const,
      decision: 'revoked' as const,
      version: null,
      providers: [],
      dataCategories: [],
      source: 'ai_consent_prompt' as const,
      decidedAt: now,
    };
    const { routes, useCases } = buildRoutes(user, { revokeConsent: vi.fn(async () => record) });
    const response = await routes.postConsent(
      request('/api/v1/me/consents', {
        method: 'POST',
        body: JSON.stringify({ decision: 'revoked', kind: 'ai_data_processing', source: 'ai_consent_prompt' }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(useCases.revokeConsent).toHaveBeenCalledWith(user, {
      kind: 'ai_data_processing',
      source: 'ai_consent_prompt',
    });
    expect(await response.json()).toMatchObject({ id: 'c2', decision: 'revoked' });
  });
  it('rejects a "backfill" source — reserved for the ETL — with the error envelope', async () => {
    const { routes } = buildRoutes(user);
    const response = await routes.postConsent(
      request('/api/v1/me/consents', {
        method: 'POST',
        body: JSON.stringify({ decision: 'revoked', kind: 'terms', source: 'backfill' }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(400);
  });
});
describe('POST /api/v1/me/age-verification', () => {
  it('passes a birth date straight through and maps the record', async () => {
    const record = {
      userId: user.userId,
      birthDate: '2000-01-01',
      method: 'birth_date' as const,
      verifiedAt: now,
    };
    const { routes, useCases } = buildRoutes(user, { verifyAge: vi.fn(async () => record) });
    const response = await routes.postAgeVerification(
      request('/api/v1/me/age-verification', {
        method: 'POST',
        body: JSON.stringify({ birthDate: '2000-01-01' }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(useCases.verifyAge).toHaveBeenCalledWith(user, { birthDate: '2000-01-01' });
    expect(await response.json()).toEqual({
      method: 'birth_date',
      birthDateOnFile: true,
      verifiedAt: now.toISOString(),
    });
  });
  it('rejects a body that is neither a birth date nor an attestation', async () => {
    const { routes } = buildRoutes(user);
    const response = await routes.postAgeVerification(
      request('/api/v1/me/age-verification', { method: 'POST', body: JSON.stringify({ nonsense: true }) }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'kernel.invalid_body' } });
  });
});
describe('GET/PATCH /api/v1/me/preferences', () => {
  it('reads preferences from the account summary', async () => {
    const { routes } = buildRoutes(user);
    const response = await routes.getPreferences(request('/api/v1/me/preferences'), {
      params: Promise.resolve({}),
    });
    expect(await response.json()).toMatchObject({ defaultAspectRatio: '3:4', studioTourSeenAt: null });
  });
  it('patches only the fields sent, converting studioTourSeenAt to a Date', async () => {
    const { routes, useCases } = buildRoutes(user, {
      updatePreferences: vi.fn(async () => ({
        ...baseSummary.preferences,
        haptics: false,
        studioTourSeenAt: now,
      })),
    });
    const response = await routes.patchPreferences(
      request('/api/v1/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ haptics: false, studioTourSeenAt: now.toISOString() }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(useCases.updatePreferences).toHaveBeenCalledWith(user, { haptics: false, studioTourSeenAt: now });
    expect(await response.json()).toMatchObject({ haptics: false, studioTourSeenAt: now.toISOString() });
  });
});
describe('GET /api/v1/me/export', () => {
  it('maps a full export, including a null profile/age/teaser', async () => {
    const exportData = {
      exportedAt: now,
      userId: user.userId,
      accounts: {
        profile: null,
        consents: [],
        ageVerification: null,
        preferences: { ...baseSummary.preferences, userId: user.userId, updatedAt: null },
        teaser: null,
      },
      other: { credits: { balance: 100 } },
    };
    const { routes } = buildRoutes(user, { exportAccountData: vi.fn(async () => exportData) });
    const response = await routes.getExport(request('/api/v1/me/export'), { params: Promise.resolve({}) });
    expect(await response.json()).toEqual({
      exportedAt: now.toISOString(),
      userId: user.userId,
      accounts: {
        profile: null,
        consents: [],
        ageVerification: null,
        preferences: { ...baseSummary.preferences, updatedAt: null },
        teaser: null,
      },
      other: { credits: { balance: 100 } },
    });
  });
});
describe('POST /api/v1/me/deletion', () => {
  it('maps the deletion outcome', async () => {
    const { routes, useCases } = buildRoutes(user, {
      requestAccountDeletion: vi.fn(async () => ({
        outcome: 'erased_with_retention' as const,
        retainedCategories: ['suspension_record' as const],
      })),
    });
    const response = await routes.postDeletion(request('/api/v1/me/deletion', { method: 'POST' }), {
      params: Promise.resolve({}),
    });
    expect(useCases.requestAccountDeletion).toHaveBeenCalledWith(user);
    expect(await response.json()).toEqual({
      outcome: 'erased_with_retention',
      retainedCategories: ['suspension_record'],
    });
  });
});
