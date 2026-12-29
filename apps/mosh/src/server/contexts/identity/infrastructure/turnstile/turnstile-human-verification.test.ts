import { describe, expect, it, vi } from 'vitest';
import { createTurnstileHumanVerification } from './turnstile-human-verification';
function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
describe('createTurnstileHumanVerification', () => {
  it('fails closed for a null token without calling out', async () => {
    const fetchImpl = vi.fn();
    const verified = await createTurnstileHumanVerification({
      fetch: fetchImpl as never,
      secretKey: 'secret',
    }).verify({
      token: null,
      remoteIp: null,
    });
    expect(verified).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('fails closed when the secret is unconfigured, without calling out (an unconfigured check must never silently pass)', async () => {
    const fetchImpl = vi.fn();
    const verified = await createTurnstileHumanVerification({
      fetch: fetchImpl as never,
      secretKey: undefined,
    }).verify({
      token: 'a-token',
      remoteIp: null,
    });
    expect(verified).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('returns true only for success: true', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ success: true }));
    const verified = await createTurnstileHumanVerification({
      fetch: fetchImpl as never,
      secretKey: 'secret',
    }).verify({
      token: 'a-token',
      remoteIp: '1.2.3.4',
    });
    expect(verified).toBe(true);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    const body = new URLSearchParams(init.body as URLSearchParams);
    expect(body.get('secret')).toBe('secret');
    expect(body.get('response')).toBe('a-token');
    expect(body.get('remoteip')).toBe('1.2.3.4');
  });
  it('returns false for success: false', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse({ success: false, 'error-codes': ['invalid-input-response'] }));
    const verified = await createTurnstileHumanVerification({
      fetch: fetchImpl as never,
      secretKey: 'secret',
    }).verify({
      token: 'bad-token',
      remoteIp: null,
    });
    expect(verified).toBe(false);
  });
  it('fails closed on a non-2xx response', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('error', { status: 500 }));
    const verified = await createTurnstileHumanVerification({
      fetch: fetchImpl as never,
      secretKey: 'secret',
    }).verify({
      token: 'a-token',
      remoteIp: null,
    });
    expect(verified).toBe(false);
  });
  it('fails closed on a network error', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('network down'));
    const verified = await createTurnstileHumanVerification({
      fetch: fetchImpl as never,
      secretKey: 'secret',
    }).verify({
      token: 'a-token',
      remoteIp: null,
    });
    expect(verified).toBe(false);
  });
});
