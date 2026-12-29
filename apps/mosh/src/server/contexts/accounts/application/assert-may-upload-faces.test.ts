import { AI_DATA_PROCESSING_CONSENT_VERSION } from '@/contracts/consent';
import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock } from '@/server/kernel/testing/fakes';
import { makeAssertMayUploadFaces } from './assert-may-upload-faces';
import { inMemoryAgeVerifications, inMemoryConsents } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const now = fixedClock('2026-09-16T12:00:00Z');
const tx = {} as Transaction;
describe('assertMayUploadFaces', () => {
  it('refuses when AI data-processing consent was never granted', async () => {
    const assertMayUploadFaces = makeAssertMayUploadFaces({
      consents: inMemoryConsents(),
      ageVerifications: inMemoryAgeVerifications(),
      clock: now,
    });
    await expect(assertMayUploadFaces(owner)).rejects.toMatchObject({
      kind: 'forbidden',
      code: 'accounts.ai_consent_required',
    });
  });
  it('requires current consent and a valid age check for a face upload', async () => {
    const consents = inMemoryConsents();
    const ageVerifications = inMemoryAgeVerifications();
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
    await ageVerifications.upsert(tx, {
      userId: owner,
      birthDate: '2015-01-01',
      method: 'birth_date',
      verifiedAt: now.now(),
    });
    const assertMayUploadFaces = makeAssertMayUploadFaces({ consents, ageVerifications, clock: now });
    await expect(assertMayUploadFaces(owner)).rejects.toMatchObject({ code: 'accounts.age_required' });
    const confirmedAccount = inMemoryAgeVerifications();
    await confirmedAccount.upsert(tx, {
      userId: owner,
      birthDate: null,
      method: 'attestation',
      verifiedAt: now.now(),
    });
    const checkUpload = makeAssertMayUploadFaces({ consents, ageVerifications: confirmedAccount, clock: now });
    await expect(checkUpload(owner)).resolves.toBeUndefined();
  });
});
