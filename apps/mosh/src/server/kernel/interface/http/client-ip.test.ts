import { describe, expect, it } from 'vitest';
import { trustedClientIp } from './client-ip';

describe('client address', () => {
  it('ignores forwarding headers unless explicitly trusted', () => {
    const headers = new Headers({ 'cf-connecting-ip': '192.0.2.1', 'x-real-ip': '192.0.2.3' });
    expect(trustedClientIp(headers, '')).toBeNull();
    expect(trustedClientIp(headers, 'x-real-ip')).toBe('192.0.2.3');
  });
  it('accepts a single proxy-provided address', () => {
    const headers = new Headers({ 'x-real-ip': '2001:db8::1', 'x-forwarded-for': '192.0.2.1,192.0.2.2' });
    expect(trustedClientIp(headers, 'x-real-ip')).toBe('2001:db8::1');
    expect(trustedClientIp(headers, 'x-forwarded-for')).toBeNull();
  });
});
