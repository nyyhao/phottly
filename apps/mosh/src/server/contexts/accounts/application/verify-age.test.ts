import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/kernel/application/ports';
import type { UserId } from '@/server/kernel/domain/brand';
import { fixedClock, immediateUnitOfWork } from '@/server/kernel/testing/fakes';
import { makeVerifyAge } from './verify-age';
import { inMemoryAgeVerifications } from './testing/fakes';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const ownerActor: Actor = { kind: 'user', userId: owner, isAdmin: false };
const clock = fixedClock('2026-09-16T12:00:00Z');
function setup() {
  const ageVerifications = inMemoryAgeVerifications();
  const verifyAge = makeVerifyAge({ uow: immediateUnitOfWork(), ageVerifications, clock });
  return { verifyAge, ageVerifications };
}
describe('verifyAge', () => {
  it('records a real birth date, method `birth_date`', async () => {
    const { verifyAge, ageVerifications } = setup();
    const record = await verifyAge(ownerActor, { birthDate: '1998-04-02' });
    expect(record).toMatchObject({ birthDate: '1998-04-02', method: 'birth_date' });
    await expect(ageVerifications.get(owner)).resolves.toEqual(record);
  });
  it('records a plain attestation, method `attestation`, no date', async () => {
    const { verifyAge } = setup();
    const record = await verifyAge(ownerActor, { attest: true });
    expect(record).toMatchObject({ birthDate: null, method: 'attestation' });
  });
  it('is idempotent: resubmitting the same birth date changes nothing', async () => {
    const { verifyAge } = setup();
    const first = await verifyAge(ownerActor, { birthDate: '1998-04-02' });
    clock.advance(1000);
    const second = await verifyAge(ownerActor, { birthDate: '1998-04-02' });
    expect(second).toEqual(first);
  });
  it('lets a birth date upgrade a prior attestation (the trigger only blocks a non-null value from changing)', async () => {
    const { verifyAge } = setup();
    await verifyAge(ownerActor, { attest: true });
    const upgraded = await verifyAge(ownerActor, { birthDate: '1998-04-02' });
    expect(upgraded).toMatchObject({ birthDate: '1998-04-02', method: 'birth_date' });
  });
  it('attesting again once already attested is a no-op', async () => {
    const { verifyAge } = setup();
    const first = await verifyAge(ownerActor, { attest: true });
    const second = await verifyAge(ownerActor, { attest: true });
    expect(second).toEqual(first);
  });
  it('refuses to change an already-recorded birth date', async () => {
    const { verifyAge } = setup();
    await verifyAge(ownerActor, { birthDate: '1998-04-02' });
    await expect(verifyAge(ownerActor, { birthDate: '1999-01-01' })).rejects.toMatchObject({
      kind: 'conflict',
      code: 'accounts.birth_date_already_set',
    });
  });
  it('rejects an invalid birth date before writing anything', async () => {
    const { verifyAge, ageVerifications } = setup();
    await expect(verifyAge(ownerActor, { birthDate: 'not-a-date' })).rejects.toMatchObject({
      kind: 'invalid',
      code: 'accounts.invalid_birth_date',
    });
    await expect(ageVerifications.get(owner)).resolves.toBeNull();
  });
  it('refuses a system actor', async () => {
    const { verifyAge } = setup();
    await expect(verifyAge({ kind: 'system', name: 'worker' }, { attest: true })).rejects.toMatchObject({
      code: 'accounts.actor_not_user',
    });
  });
});
