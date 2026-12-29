import { describe, expect, it } from 'vitest';
import type { UserId } from '@/server/kernel/domain/brand';
import { createSuspension, isSuspensionActive } from './suspension';
const userId = 'user-1' as UserId;
describe('createSuspension', () => {
  it('builds a temporary suspension with an end date', () => {
    const suspension = createSuspension({
      id: 's1',
      userId,
      kind: 'temporary',
      reason: 'Blocked prompt',
      promptExcerpt: null,
      startsAt: new Date('2026-01-01T00:00:00Z'),
      endsAt: new Date('2026-01-31T00:00:00Z'),
      createdBy: null,
    });
    expect(suspension.liftedAt).toBeNull();
    expect(suspension.createdAt).toEqual(suspension.startsAt);
  });
  it('builds a permanent suspension with no end date', () => {
    const suspension = createSuspension({
      id: 's2',
      userId,
      kind: 'permanent',
      reason: 'Zero tolerance violation',
      promptExcerpt: null,
      startsAt: new Date('2026-01-01T00:00:00Z'),
      endsAt: null,
      createdBy: 'admin-1' as UserId,
    });
    expect(suspension.endsAt).toBeNull();
  });
  it('refuses a permanent suspension with an end date', () => {
    expect(() =>
      createSuspension({
        id: 's3',
        userId,
        kind: 'permanent',
        reason: 'x',
        promptExcerpt: null,
        startsAt: new Date(),
        endsAt: new Date(Date.now() + 1000),
        createdBy: null,
      }),
    ).toThrow(/no end date/);
  });
  it('refuses a temporary suspension with no end date', () => {
    expect(() =>
      createSuspension({
        id: 's4',
        userId,
        kind: 'temporary',
        reason: 'x',
        promptExcerpt: null,
        startsAt: new Date(),
        endsAt: null,
        createdBy: null,
      }),
    ).toThrow(/end date/);
  });
  it('refuses an end date at or before the start', () => {
    const startsAt = new Date('2026-01-01T00:00:00Z');
    expect(() =>
      createSuspension({
        id: 's5',
        userId,
        kind: 'temporary',
        reason: 'x',
        promptExcerpt: null,
        startsAt,
        endsAt: startsAt,
        createdBy: null,
      }),
    ).toThrow(/end after it starts/);
  });
  it('refuses a blank reason', () => {
    expect(() =>
      createSuspension({
        id: 's6',
        userId,
        kind: 'permanent',
        reason: '   ',
        promptExcerpt: null,
        startsAt: new Date(),
        endsAt: null,
        createdBy: null,
      }),
    ).toThrow(/reason/);
  });
});
describe('isSuspensionActive', () => {
  const now = new Date('2026-06-01T00:00:00Z');
  it('is active with no end date and no lift', () => {
    expect(isSuspensionActive({ liftedAt: null, endsAt: null }, now)).toBe(true);
  });
  it('is active while the end date is in the future', () => {
    expect(isSuspensionActive({ liftedAt: null, endsAt: new Date('2026-06-02T00:00:00Z') }, now)).toBe(true);
  });
  it('is not active once the end date has passed', () => {
    expect(isSuspensionActive({ liftedAt: null, endsAt: new Date('2026-05-01T00:00:00Z') }, now)).toBe(false);
  });
  it('is not active once lifted, regardless of the end date', () => {
    expect(isSuspensionActive({ liftedAt: new Date('2026-05-01T00:00:00Z'), endsAt: null }, now)).toBe(false);
  });
});
