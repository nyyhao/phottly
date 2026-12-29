import { AI_DATA_PROCESSING_CONSENT_VERSION } from '@/contracts/consent';
import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { makeAssertMayGenerate } from './assert-may-generate';
import { inMemoryAgeVerifications, inMemoryConsents } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const now = fixedClock('2026-09-16T12:00:00Z');
const tx = {} as Transaction;
function setup() {
  const consents = inMemoryConsents();
  const ageVerifications = inMemoryAgeVerifications();
  const assertMayGenerate = makeAssertMayGenerate({ consents, ageVerifications, clock: now });
  return { assertMayGenerate, consents, ageVerifications };
}
describe('assertMayGenerate', () => {
  it('passes with no guards at all', async () => {
    const { assertMayGenerate } = setup();
    await expect(assertMayGenerate(owner, [])).resolves.toBeUndefined();
  });
  it('refuses `ai_consent` when nothing was ever granted', async () => {
    const { assertMayGenerate } = setup();
    await expect(assertMayGenerate(owner, ['ai_consent'])).rejects.toMatchObject({
      kind: 'forbidden',
      code: 'accounts.ai_consent_required',
    });
  });
  it('requests new consent when the disclosed providers change', async () => {
    const { assertMayGenerate, consents } = setup();
    await consents.insert(tx, {
      id: 'c-1',
      userId: owner,
      kind: 'ai_data_processing',
      decision: 'granted',
      version: 'prior-roster',
      providers: [],
      dataCategories: [],
      source: 'ai_consent_prompt',
      decidedAt: now.now(),
    });
    await expect(assertMayGenerate(owner, ['ai_consent'])).rejects.toMatchObject({
      code: 'accounts.ai_consent_required',
    });
  });
  it('passes `ai_consent` once granted', async () => {
    const { assertMayGenerate, consents } = setup();
    await consents.insert(tx, {
      id: 'c-1',
      userId: owner,
      kind: 'ai_data_processing',
      decision: 'granted',
      version: AI_DATA_PROCESSING_CONSENT_VERSION,
      providers: [],
      dataCategories: [],
      source: 'ai_consent_prompt',
      decidedAt: now.now(),
    });
    await expect(assertMayGenerate(owner, ['ai_consent'])).resolves.toBeUndefined();
  });
  it('refuses `ai_consent` once revoked, even after an earlier grant', async () => {
    const { assertMayGenerate, consents } = setup();
    await consents.insert(tx, {
      id: 'c-1',
      userId: owner,
      kind: 'ai_data_processing',
      decision: 'granted',
      version: AI_DATA_PROCESSING_CONSENT_VERSION,
      providers: [],
      dataCategories: [],
      source: 'ai_consent_prompt',
      decidedAt: new Date('2026-09-15T00:00:00Z'),
    });
    await consents.insert(tx, {
      id: 'c-2',
      userId: owner,
      kind: 'ai_data_processing',
      decision: 'revoked',
      version: AI_DATA_PROCESSING_CONSENT_VERSION,
      providers: [],
      dataCategories: [],
      source: 'ai_consent_prompt',
      decidedAt: new Date('2026-09-16T00:00:00Z'),
    });
    await expect(assertMayGenerate(owner, ['ai_consent'])).rejects.toMatchObject({
      code: 'accounts.ai_consent_required',
    });
  });
  it('refuses `age` when no verification record exists at all', async () => {
    const { assertMayGenerate } = setup();
    await expect(assertMayGenerate(owner, ['age'])).rejects.toMatchObject({
      kind: 'forbidden',
      code: 'accounts.age_required',
    });
  });
  it('passes `age` for an attested record — no birth date, but the 18+ confirmation is on file', async () => {
    const { assertMayGenerate, ageVerifications } = setup();
    await ageVerifications.upsert(tx, {
      userId: owner,
      birthDate: null,
      method: 'attestation',
      verifiedAt: now.now(),
    });
    await expect(assertMayGenerate(owner, ['age'])).resolves.toBeUndefined();
  });
  it('refuses `age` when the birth date on file is under the floor', async () => {
    const { assertMayGenerate, ageVerifications } = setup();
    await ageVerifications.upsert(tx, {
      userId: owner,
      birthDate: '2015-01-01',
      method: 'birth_date',
      verifiedAt: now.now(),
    });
    await expect(assertMayGenerate(owner, ['age'])).rejects.toMatchObject({
      kind: 'forbidden',
      code: 'accounts.age_required',
    });
  });
  it('passes `age` for an adult birth date', async () => {
    const { assertMayGenerate, ageVerifications } = setup();
    await ageVerifications.upsert(tx, {
      userId: owner,
      birthDate: '1990-01-01',
      method: 'birth_date',
      verifiedAt: now.now(),
    });
    await expect(assertMayGenerate(owner, ['age'])).resolves.toBeUndefined();
  });
  it('checks every guard a mode names, failing on the first one that is not met', async () => {
    const { assertMayGenerate } = setup();
    await expect(assertMayGenerate(owner, ['ai_consent', 'age'])).rejects.toMatchObject({
      code: 'accounts.ai_consent_required',
    });
  });
});
