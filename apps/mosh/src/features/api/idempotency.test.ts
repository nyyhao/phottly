import { describe, expect, it } from 'vitest';
import { newIdempotencyKey } from './idempotency';
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
describe('newIdempotencyKey', () => {
  it('mints a UUIDv7', () => {
    expect(newIdempotencyKey()).toMatch(UUID_V7);
  });
  it('mints a fresh key per call — one key per user action, never reused', () => {
    expect(newIdempotencyKey()).not.toBe(newIdempotencyKey());
  });
});
