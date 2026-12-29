import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeRecordConsent } from './record-consent';
import { inMemoryConsents } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const clock = fixedClock('2026-09-16T12:00:00Z');
function setup() {
  const consents = inMemoryConsents();
  const recordConsent = makeRecordConsent({ uow: immediateUnitOfWork(), consents, clock, ids: sequentialIds() });
  return { recordConsent, consents };
}
describe('recordConsent', () => {
  it('appends a granted decision', async () => {
    const { recordConsent, consents } = setup();
    const record = await recordConsent(ownerActor, {
      kind: 'ai_data_processing',
      version: '2026-07-20.v2',
      providers: ['OpenAI'],
      dataCategories: ['photos/images'],
      source: 'ai_consent_prompt',
    });
    expect(record).toMatchObject({ decision: 'granted', version: '2026-07-20.v2' });
    await expect(consents.getCurrent(owner, 'ai_data_processing')).resolves.toEqual(record);
  });
  it('appends a second grant rather than replacing the first (append-only history)', async () => {
    const { recordConsent, consents } = setup();
    await recordConsent(ownerActor, {
      kind: 'terms',
      version: null,
      providers: [],
      dataCategories: [],
      source: 'signup_checkbox',
    });
    clock.advance(1000);
    const second = await recordConsent(ownerActor, {
      kind: 'terms',
      version: 'v2',
      providers: [],
      dataCategories: [],
      source: 'legal_consent_route',
    });
    expect(await consents.getCurrent(owner, 'terms')).toEqual(second);
  });
  it('refuses `backfill` as a live source', async () => {
    const { recordConsent } = setup();
    await expect(
      recordConsent(ownerActor, {
        kind: 'terms',
        version: null,
        providers: [],
        dataCategories: [],
        source: 'backfill',
      }),
    ).rejects.toMatchObject({ code: 'accounts.consent_source_reserved' });
  });
  it('refuses a system actor', async () => {
    const { recordConsent } = setup();
    await expect(
      recordConsent(
        { kind: 'system', name: 'etl' },
        { kind: 'terms', version: null, providers: [], dataCategories: [], source: 'signup_checkbox' },
      ),
    ).rejects.toMatchObject({ code: 'accounts.actor_not_user' });
  });
});
