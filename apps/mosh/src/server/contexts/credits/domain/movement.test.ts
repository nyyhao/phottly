import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createMovement, type Movement } from './movement';
const owner = '11111111-1111-4111-8111-111111111111' as UserId;
const admin = '22222222-2222-4222-8222-222222222222' as UserId;
function movement(overrides: Partial<Movement> = {}): Movement {
  return {
    userId: owner,
    delta: -100,
    reason: 'generation_charge',
    reference: { type: 'run', id: 'run-1' },
    idempotencyKey: 'run:run-1:charge',
    note: null,
    actorUserId: null,
    ...overrides,
  };
}
describe('createMovement', () => {
  it('accepts a valid charge, grant, refund and clawback', () => {
    expect(createMovement(movement())).toEqual(movement());
    expect(
      createMovement(movement({ delta: 100, reason: 'purchase', reference: { type: 'purchase', id: 'p-1' } })),
    ).toMatchObject({
      delta: 100,
    });
    expect(
      createMovement(
        movement({ delta: 100, reason: 'generation_refund', reference: { type: 'run', id: 'run-1' } }),
      ),
    ).toMatchObject({ delta: 100 });
    expect(
      createMovement(
        movement({ delta: -50, reason: 'billing_clawback', reference: { type: 'refund', id: 're-1' } }),
      ),
    ).toMatchObject({ delta: -50 });
  });
  it('accepts an admin adjustment in either direction, with an actor and a note', () => {
    const grant = createMovement(
      movement({
        delta: 25,
        reason: 'admin_adjustment',
        reference: null,
        actorUserId: admin,
        note: 'goodwill credit',
      }),
    );
    expect(grant).toMatchObject({ delta: 25, actorUserId: admin, note: 'goodwill credit' });
    const debit = createMovement(
      movement({
        delta: -25,
        reason: 'admin_adjustment',
        reference: null,
        actorUserId: admin,
        note: 'reversed goodwill credit',
      }),
    );
    expect(debit).toMatchObject({ delta: -25 });
  });
  it('rejects a zero or fractional delta', () => {
    expect(() => createMovement(movement({ delta: 0 }))).toThrow(/non-zero/);
    expect(() => createMovement(movement({ delta: 1.5 }))).toThrow(/non-zero/);
  });
  it.each([
    ['generation_charge', 100],
    ['billing_clawback', 100],
  ] as const)('rejects a positive delta for %s', (reason, delta) => {
    expect(() => createMovement(movement({ reason, delta, reference: { type: 'run', id: 'x' } }))).toThrow(
      /always debits/,
    );
  });
  it.each([
    ['purchase', -100],
    ['generation_refund', -100],
  ] as const)('rejects a negative delta for %s', (reason, delta) => {
    expect(() => createMovement(movement({ reason, delta, reference: { type: 'run', id: 'x' } }))).toThrow(
      /always credits/,
    );
  });
  it('rejects an admin adjustment with no actor or no note', () => {
    expect(() =>
      createMovement(movement({ reason: 'admin_adjustment', delta: 10, reference: null, note: 'why' })),
    ).toThrow(/records who made it/);
    expect(() =>
      createMovement(
        movement({ reason: 'admin_adjustment', delta: 10, reference: null, actorUserId: admin, note: null }),
      ),
    ).toThrow(/records why/);
    expect(() =>
      createMovement(
        movement({ reason: 'admin_adjustment', delta: 10, reference: null, actorUserId: admin, note: '   ' }),
      ),
    ).toThrow(/records why/);
  });
  it('rejects an actor on any reason other than an admin adjustment', () => {
    expect(() => createMovement(movement({ actorUserId: admin }))).toThrow(
      /Only an admin adjustment records an actor/,
    );
  });
  it('rejects an empty idempotency key', () => {
    expect(() => createMovement(movement({ idempotencyKey: '  ' }))).toThrow(/idempotency key/);
  });
  it('rejects a reference with an empty id', () => {
    expect(() => createMovement(movement({ reference: { type: 'run', id: ' ' } }))).toThrow(
      /reference needs an id/,
    );
  });
});
