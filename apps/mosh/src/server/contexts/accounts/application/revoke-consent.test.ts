import { describe, expect, it } from 'vitest';
import type { Actor, Transaction } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork, sequentialIds } from '@/server/kernel/testing/fakes';
import { makeRevokeConsent } from './revoke-consent';
import { inMemoryConsents } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const clock = fixedClock('2026-09-16T12:00:00Z');
const tx = {} as Transaction;
function setup() {
  const consents = inMemoryConsents();
  const revokeConsent = makeRevokeConsent({ uow: immediateUnitOfWork(), consents, clock, ids: sequentialIds() });
  return { revokeConsent, consents };
}
describe('revokeConsent', () => {
  it('carries the granted disclosure forward onto the revoked row', async () => {
    const { revokeConsent, consents } = setup();
    await consents.insert(tx, {
      id: 'c-1',
      userId: owner,
      kind: 'ai_data_processing',
      decision: 'granted',
      version: 'v2',
      providers: ['OpenAI'],
      dataCategories: ['photos/images'],
      source: 'ai_consent_prompt',
      decidedAt: clock.now(),
    });
    const revoked = await revokeConsent(ownerActor, { kind: 'ai_data_processing', source: 'ai_consent_prompt' });
    expect(revoked).toMatchObject({ decision: 'revoked', version: 'v2', providers: ['OpenAI'] });
  });
  it('appends an empty revoked row when nothing was ever granted', async () => {
    const { revokeConsent } = setup();
    const revoked = await revokeConsent(ownerActor, { kind: 'terms', source: 'legal_consent_route' });
    expect(revoked).toMatchObject({ decision: 'revoked', version: null, providers: [], dataCategories: [] });
  });
  it('is idempotent once already revoked: no new row is appended', async () => {
    const { revokeConsent, consents } = setup();
    const first = await revokeConsent(ownerActor, { kind: 'terms', source: 'legal_consent_route' });
    const second = await revokeConsent(ownerActor, { kind: 'terms', source: 'legal_consent_route' });
    expect(second).toEqual(first);
    expect(consents.all()).toHaveLength(1);
  });
  it('refuses a system actor', async () => {
    const { revokeConsent } = setup();
    await expect(
      revokeConsent({ kind: 'system', name: 'etl' }, { kind: 'terms', source: 'legal_consent_route' }),
    ).rejects.toMatchObject({
      code: 'accounts.actor_not_user',
    });
  });
});
