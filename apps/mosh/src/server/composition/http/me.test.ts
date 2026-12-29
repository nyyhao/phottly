import { AI_DATA_PROCESSING_CONSENT_VERSION } from '@/contracts/consent';
import { describe, expect, it, vi } from 'vitest';
import type { AccountSummary } from '@/server/contexts/accounts';
import type { SubscriptionSummary } from '@/server/contexts/billing';
import type { AuthUserIdentity, Role } from '@/server/contexts/identity';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { composeMeSummary, type MeDeps } from './me';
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
const eligibleSummary: AccountSummary = {
  userId: user.userId,
  audience: 'woman',
  audienceSetAt: now,
  onboarded: true,
  onboardedAt: now,
  consents: {
    terms: { decision: 'granted', version: '1.0', providers: [], dataCategories: [], decidedAt: now },
    ai_data_processing: {
      decision: 'granted',
      version: AI_DATA_PROCESSING_CONSENT_VERSION,
      providers: ['openai'],
      dataCategories: ['images'],
      decidedAt: now,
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
const noSubscription: SubscriptionSummary = { hasActiveSubscription: false };
const registeredIdentity: AuthUserIdentity = {
  email: 'member@example.com',
  displayName: 'Member',
  createdAt: new Date('2025-12-01T00:00:00.000Z'),
};
function buildDeps(overrides: Partial<MeDeps> = {}): MeDeps {
  return {
    accounts: { getAccountSummary: vi.fn(async (): Promise<AccountSummary> => eligibleSummary) },
    identity: {
      getRole: vi.fn(async (): Promise<Role> => 'member'),
      getIdentitySummary: vi.fn(async (): Promise<AuthUserIdentity> => registeredIdentity),
    },
    billing: { getSubscriptionSummary: vi.fn(async (): Promise<SubscriptionSummary> => noSubscription) },
    credits: { getBalance: vi.fn(async () => 250) },
    ...overrides,
  };
}
describe('composeMeSummary', () => {
  it('joins accounts, identity, billing and credits into one response', async () => {
    const deps = buildDeps();
    const summary = await composeMeSummary(deps, user);
    expect(summary.userId).toBe(user.userId);
    expect(summary.role).toBe('member');
    expect(summary.creditsBalance).toBe(250);
    expect(summary.subscription).toEqual({ hasActiveSubscription: false });
    expect(summary.audienceSetAt).toBe(now.toISOString());
    expect(summary.email).toBe('member@example.com');
    expect(summary.displayName).toBe('Member');
    expect(summary.registeredAt).toBe('2025-12-01T00:00:00.000Z');
    expect(deps.accounts.getAccountSummary).toHaveBeenCalledWith(user);
    expect(deps.identity.getRole).toHaveBeenCalledWith(user.userId);
    expect(deps.identity.getIdentitySummary).toHaveBeenCalledWith(user.userId);
    expect(deps.billing.getSubscriptionSummary).toHaveBeenCalledWith(user);
    expect(deps.credits.getBalance).toHaveBeenCalledWith(user);
  });
  it('falls back through email to "User" when the identity has no stored display name', async () => {
    const deps = buildDeps({
      identity: {
        getRole: vi.fn(async (): Promise<Role> => 'member'),
        getIdentitySummary: vi.fn(async (): Promise<AuthUserIdentity> => ({
          ...registeredIdentity,
          displayName: null,
        })),
      },
    });
    await expect(composeMeSummary(deps, user)).resolves.toMatchObject({ displayName: 'member@example.com' });
    const nameless = buildDeps({
      identity: {
        getRole: vi.fn(async (): Promise<Role> => 'member'),
        getIdentitySummary: vi.fn(async (): Promise<AuthUserIdentity> => ({
          email: null,
          displayName: null,
          createdAt: now,
        })),
      },
    });
    await expect(composeMeSummary(nameless, user)).resolves.toMatchObject({ displayName: 'User', email: null });
  });
  it('derives the two account guards from the same consents and age already read, not a new lookup', async () => {
    const summary = await composeMeSummary(buildDeps(), user);
    expect(summary.gates).toEqual({ aiConsent: true, age: true });
  });
  it('reports a blocked age gate when the account has not cleared the age floor', async () => {
    const blockedSummary: AccountSummary = {
      ...eligibleSummary,
      audience: 'unset',
      audienceSetAt: null,
      onboarded: false,
      onboardedAt: null,
      consents: {
        terms: { decision: 'never_decided', version: null, providers: [], dataCategories: [], decidedAt: null },
        ai_data_processing: {
          decision: 'never_decided',
          version: null,
          providers: [],
          dataCategories: [],
          decidedAt: null,
        },
      },
      age: { method: 'birth_date', birthDateOnFile: true, verifiedAt: now, meetsMinimumAge: false },
    };
    const deps = buildDeps({
      accounts: { getAccountSummary: vi.fn(async (): Promise<AccountSummary> => blockedSummary) },
    });
    const summary = await composeMeSummary(deps, user);
    expect(summary.gates).toEqual({ aiConsent: false, age: false });
  });
  it('embeds an active subscription with dates converted to ISO strings', async () => {
    const currentPeriodEnd = new Date('2026-02-01T00:00:00.000Z');
    const activeSubscription: SubscriptionSummary = {
      hasActiveSubscription: true,
      planTier: 'maison',
      billingCycle: 'yearly',
      monthlyCredits: 140000,
      status: 'active',
      currentPeriodEnd,
      cancelAtPeriodEnd: false,
      provider: 'stripe',
    };
    const deps = buildDeps({
      billing: { getSubscriptionSummary: vi.fn(async (): Promise<SubscriptionSummary> => activeSubscription) },
    });
    const summary = await composeMeSummary(deps, user);
    expect(summary.subscription).toEqual({
      hasActiveSubscription: true,
      planTier: 'maison',
      billingCycle: 'yearly',
      monthlyCredits: 140000,
      status: 'active',
      currentPeriodEnd: currentPeriodEnd.toISOString(),
      cancelAtPeriodEnd: false,
      provider: 'stripe',
    });
  });
});
