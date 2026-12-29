import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifySessionToken } from './session-token';
const SECRET = 'test-secret-at-least-32-characters-long';
const NOW = new Date('2026-01-01T00:00:00Z');
function sign(payload: Record<string, unknown>, secret = SECRET, alg = 'HS256'): string {
  const header = Buffer.from(JSON.stringify({ alg, typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}
function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    sub: 'a1b2c3d4-0000-0000-0000-000000000000',
    aud: 'authenticated',
    role: 'authenticated',
    exp: Math.floor(NOW.getTime() / 1000) + 3600,
    iat: Math.floor(NOW.getTime() / 1000),
    ...overrides,
  };
}
describe('verifySessionToken', () => {
  it('accepts a validly signed, unexpired token and returns the subject as the user id', () => {
    const token = sign(validPayload());
    const claims = verifySessionToken(token, SECRET, NOW);
    expect(claims).toMatchObject({ userId: 'a1b2c3d4-0000-0000-0000-000000000000' });
  });
  it('rejects a token signed with a different secret (a forged token, however its payload is shaped)', () => {
    const token = sign(validPayload({ role: 'service_role' }), 'a-completely-different-secret-value');
    expect(verifySessionToken(token, SECRET, NOW)).toBeNull();
  });
  it('rejects a token whose payload was edited after signing, even by one bit', () => {
    const [header, , signature] = sign(validPayload()).split('.');
    const tamperedPayload = Buffer.from(
      JSON.stringify(validPayload({ role: 'service_role', sub: 'someone-elses-id' })),
    ).toString('base64url');
    expect(verifySessionToken(`${header}.${tamperedPayload}.${signature}`, SECRET, NOW)).toBeNull();
  });
  it('rejects an expired token', () => {
    const token = sign(validPayload({ exp: Math.floor(NOW.getTime() / 1000) - 1 }));
    expect(verifySessionToken(token, SECRET, NOW)).toBeNull();
  });
  it('rejects a token at the exact expiry instant (exp is exclusive)', () => {
    const token = sign(validPayload({ exp: Math.floor(NOW.getTime() / 1000) }));
    expect(verifySessionToken(token, SECRET, NOW)).toBeNull();
  });
  it('rejects a token whose audience is not "authenticated"', () => {
    const token = sign(validPayload({ aud: 'anon' }));
    expect(verifySessionToken(token, SECRET, NOW)).toBeNull();
  });
  it('rejects a token signed with an algorithm other than HS256 (the classic "alg: none" style downgrade)', () => {
    const token = sign(validPayload(), SECRET, 'none');
    expect(verifySessionToken(token, SECRET, NOW)).toBeNull();
  });
  it('rejects malformed input', () => {
    expect(verifySessionToken('not-a-jwt', SECRET, NOW)).toBeNull();
    expect(verifySessionToken('a.b', SECRET, NOW)).toBeNull();
    expect(verifySessionToken('', SECRET, NOW)).toBeNull();
  });
  it('rejects a token with no subject', () => {
    const token = sign(validPayload({ sub: undefined }));
    expect(verifySessionToken(token, SECRET, NOW)).toBeNull();
  });
});
