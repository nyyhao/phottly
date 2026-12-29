import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { RunId, UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { DEFAULT_PREFERENCES } from '../domain/preferences';
import { makeEnsureAccount } from './ensure-account';
import { makeGetAccountSummary } from './get-account-summary';
import {
  inMemoryAgeVerifications,
  inMemoryConsents,
  inMemoryPreferences,
  inMemoryProfiles,
  inMemoryTeaserClaims,
} from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const admin = '22222222-2222-4222-8222-222222222222' as UserId;
const stranger = '33333333-3333-4333-8333-333333333333' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const adminActor: Actor = { kind: 'user', userId: admin, isAdmin: true };
const strangerActor: Actor = { kind: 'user', userId: stranger, isAdmin: false };
const clock = fixedClock('2026-09-16T12:00:00Z');
const tx = {} as Transaction;
function setup() {
  const profiles = inMemoryProfiles();
  const consents = inMemoryConsents();
  const ageVerifications = inMemoryAgeVerifications();
  const preferences = inMemoryPreferences();
  const teaserClaims = inMemoryTeaserClaims();
  const getAccountSummary = makeGetAccountSummary({
    profiles,
    consents,
    ageVerifications,
    preferences,
    teaserClaims,
    clock,
  });
  return { getAccountSummary, profiles, consents, ageVerifications, preferences, teaserClaims };
}
describe('getAccountSummary', () => {
  it('defaults every fact for an account that has never touched anything', async () => {
    const { getAccountSummary } = setup();
    const summary = await getAccountSummary(ownerActor);
    expect(summary).toMatchObject({
      userId: owner,
      audience: 'unset',
      onboarded: false,
      onboardedAt: null,
      preferences: DEFAULT_PREFERENCES,
      teaser: { claimed: false, claimedAt: null, runId: null },
      age: { method: null, birthDateOnFile: false, meetsMinimumAge: false },
      consents: {
        terms: { decision: 'never_decided' },
        ai_data_processing: { decision: 'never_decided' },
      },
    });
  });
  it('reads back what every table holds once the account has some history', async () => {
    const { getAccountSummary, profiles, consents, ageVerifications, teaserClaims } = setup();
    const ensureAccount = makeEnsureAccount({ uow: immediateUnitOfWork(), profiles });
    await ensureAccount(owner);
    await profiles.setAudience(tx, owner, 'woman', clock.now());
    await consents.insert(tx, {
      id: 'c-1',
      userId: owner,
      kind: 'ai_data_processing',
      decision: 'granted',
      version: 'v2',
      providers: ['OpenAI'],
      dataCategories: [],
      source: 'ai_consent_prompt',
      decidedAt: clock.now(),
    });
    await ageVerifications.upsert(tx, {
      userId: owner,
      birthDate: '2015-01-01',
      method: 'birth_date',
      verifiedAt: clock.now(),
    });
    await teaserClaims.claim(tx, owner, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' as RunId, clock.now());
    const summary = await getAccountSummary(ownerActor);
    expect(summary.audience).toBe('woman');
    expect(summary.consents.ai_data_processing).toMatchObject({ decision: 'granted', version: 'v2' });
    expect(summary.age).toMatchObject({ method: 'birth_date', birthDateOnFile: true, meetsMinimumAge: false });
    expect(summary.teaser.claimed).toBe(true);
  });
  it('reports meetsMinimumAge true for an attested record — the gate an attestation satisfies', async () => {
    const { getAccountSummary, ageVerifications } = setup();
    await ageVerifications.upsert(tx, {
      userId: owner,
      birthDate: null,
      method: 'attestation',
      verifiedAt: clock.now(),
    });
    const summary = await getAccountSummary(ownerActor);
    expect(summary.age).toMatchObject({ method: 'attestation', birthDateOnFile: false, meetsMinimumAge: true });
  });
  it('reads any account for an admin actor', async () => {
    const { getAccountSummary } = setup();
    await expect(getAccountSummary(adminActor, owner)).resolves.toMatchObject({ userId: owner });
  });
  it("refuses a non-admin reading someone else's account", async () => {
    const { getAccountSummary } = setup();
    await expect(getAccountSummary(strangerActor, owner)).rejects.toMatchObject({
      kind: 'forbidden',
      code: 'accounts.summary_forbidden',
    });
  });
  it('refuses a system actor', async () => {
    const { getAccountSummary } = setup();
    await expect(getAccountSummary({ kind: 'system', name: 'worker' })).rejects.toMatchObject({
      code: 'accounts.actor_not_user',
    });
  });
});
