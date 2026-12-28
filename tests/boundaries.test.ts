import { describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { checkOrigin, session, credential } from '@/server/auth';
import { endpoint } from '@/server/api';
import { readBytesWithCap, jsonBody } from '@/server/bytes';
import { downloadOutput, publicAddress } from '@/server/network';
import { remoteUrl } from '@/server/providers/http';
import { parseBatch } from '@/server/generation';
import { fitSettings, maxBatchBytes } from '@/lib/studio';
import { photo } from './helpers';

const localhost = '127.0.0.1:3100';
const https = 'https://studio.example.org';
const password = 'test-only-'.repeat(3);
function request(method = 'GET', host = localhost, headers: Record<string, string> = {}) {
  return new NextRequest('http://' + host + '/api/jobs', { method, headers: { Host: host, ...headers } });
}
describe('server access', () => {
  it('only opens a password-free development workspace on the loopback interface', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('PHOTTLY_ORIGIN', undefined);
    vi.stubEnv('PHOTTLY_PASSWORD', undefined);
    expect(session(request()).access).toBe('open');
    expect(session(request('GET', 'studio.example.org')).access).toBe('setup');
    expect(session(request('GET', 'localhost.example.org')).access).toBe('setup');
  });

  it('fails closed until both origin and a strong password are configured', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('PHOTTLY_ORIGIN', undefined);
    vi.stubEnv('PHOTTLY_PASSWORD', undefined);
    vi.stubEnv('WAVESPEED_API_KEY', 'test');
    expect(session(request())).toMatchObject({ access: 'setup', connected: [] });
    vi.stubEnv('PHOTTLY_ORIGIN', 'http://' + localhost);
    vi.stubEnv('PHOTTLY_PASSWORD', 'short');
    expect(checkOrigin(request())).toBeNull();
    vi.stubEnv('PHOTTLY_PASSWORD', password);
    expect(session(request())).toMatchObject({ access: 'locked', connected: [] });
    const handler = vi.fn(() => Response.json({ ok: true }));
    const result = await endpoint(request(), handler);
    expect(result.status).toBe(401);
    expect(result.headers.get('Cache-Control')).toContain('no-store');
    expect(handler).not.toHaveBeenCalled();
    vi.stubEnv('PHOTTLY_ORIGIN', 'http://studio.example.org');
    expect(checkOrigin(request('GET', 'studio.example.org'))).toBeNull();
    vi.stubEnv('PHOTTLY_ORIGIN', https);
    expect(checkOrigin(request('GET', 'studio.example.org'))?.secure).toBe(true);
  });

  it('blocks foreign hosts, cross-site access, and unmarked writes', () => {
    vi.stubEnv('PHOTTLY_ORIGIN', https);
    vi.stubEnv('PHOTTLY_PASSWORD', password);
    const host = 'studio.example.org';
    const headers = { 'X-Phottly': 'studio', Origin: https };
    expect(checkOrigin(request('DELETE', host, headers))?.secure).toBe(true);
    for (const input of [
      request('GET', 'example.org'),
      request('GET', host, { 'Sec-Fetch-Site': 'cross-site' }),
      request('PATCH', host, { 'X-Phottly': 'studio' }),
      request('POST', host, { Origin: https }),
      request('POST', host, { ...headers, Origin: 'https://other.example.org' }),
    ])
      expect(() => checkOrigin(input)).toThrow(/origin/);
  });

  it('does not silently switch key sources on pending jobs', () => {
    vi.stubEnv('FAL_KEY', 'configured');
    const custom = request('GET', localhost, { 'x-provider-key': 'override' });
    expect(credential(custom, 'fal')).toEqual({ keySource: 'tab', key: 'override' });
    expect(credential(custom, 'fal', 'server').key).toBe('configured');
    expect(() => credential(request(), 'fal', 'tab')).toThrow(/Connect/);
    expect(() => credential(request('GET', localhost, { 'x-provider-key': 'two words' }), 'fal')).toThrow(
      /format/,
    );
  });

  it('never sends raw exception details to the browser', async () => {
    const result = await endpoint(
      request(),
      () => {
        throw new Error('confidential');
      },
      true,
    );
    expect(result.status).toBe(500);
    expect(await result.text()).not.toContain('confidential');
  });
});

describe('media transfer', () => {
  it.each([
    'file:///photo.jpg',
    'http://example.org',
    'https://user@example.org/path',
    'https://example.org:8080/a',
    'not a URL',
  ])('rejects invalid media location %s', (url) => {
    expect(() => remoteUrl(url)).toThrow();
  });

  it.each([
    '127.0.0.1',
    '::1',
    '::ffff:10.1.1.1',
    '10.0.0.1',
    '169.254.1.1',
    '172.16.0.1',
    '192.168.0.1',
    'fc00::1',
    'fe80::2',
    '100.64.1.1',
    '0.0.0.0',
  ])('rejects non-public destinations such as %s', async (address) => {
    const resolve = async () => [
      { address: '8.8.8.8', family: 4 },
      { address, family: address.includes(':') ? 6 : 4 },
    ];
    await expect(publicAddress('https://files.example.org/result', resolve)).rejects.toMatchObject({
      status: 502,
    });
  });

  it('rejects address literals and local names before resolving', async () => {
    const resolve = vi.fn(async () => [{ address: '8.8.8.8', family: 4 }]);
    for (const host of ['127.0.0.1', '[::1]', 'localhost', 'files.local', 'test.internal']) {
      await expect(publicAddress('https://' + host, resolve)).rejects.toThrow();
    }
    expect(resolve).not.toHaveBeenCalled();
    const url = 'https://files.example.org/image';
    expect((await publicAddress(url, resolve)).address.address).toBe('8.8.8.8');
    expect(resolve).toHaveBeenCalledWith('files.example.org');
  });

  it('limits redirects, checks each scheme and enforces byte caps', async () => {
    const url = 'https://files.example.org/item';
    const redirect = (to: string) => new Response(null, { status: 302, headers: { location: to } });
    const file = vi.fn().mockResolvedValueOnce(redirect('/other')).mockResolvedValue(new Response('data'));
    expect(await downloadOutput(url, 4, file)).toEqual(Buffer.from('data'));
    expect(file).toHaveBeenLastCalledWith('https://files.example.org/other', expect.any(AbortSignal));
    const loop = vi.fn(async () => redirect('/item'));
    await expect(downloadOutput(url, 10, loop)).rejects.toThrow();
    expect(loop).toHaveBeenCalledTimes(4);
    await expect(downloadOutput(url, 10, async () => redirect('http://example.org'))).rejects.toThrow();
    await expect(downloadOutput(url, 3, async () => new Response('data'))).rejects.toMatchObject({
      status: 413,
    });
  });

  it('limits uploads even with missing or inaccurate content length', async () => {
    const cancel = vi.fn();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(2));
        controller.enqueue(new Uint8Array(3));
      },
      cancel,
    });
    await expect(
      readBytesWithCap(new Response(stream, { headers: { 'content-length': '2' } }), 4),
    ).rejects.toMatchObject({ status: 413 });
    expect(cancel).toHaveBeenCalled();
    const large = new Response('a', { headers: { 'Content-Length': '100' } });
    await expect(readBytesWithCap(large, 10)).rejects.toMatchObject({ status: 413 });
    await expect(readBytesWithCap(new Response(null), 20)).rejects.toMatchObject({ status: 400 });
    await expect(jsonBody(new Request(https, { method: 'POST', body: '[' }))).rejects.toThrow(/JSON/);
  });
});

describe('multipart jobs', () => {
  const send = (form: FormData) => new Request(https, { method: 'POST', body: form });
  it('parses valid multipart data and rejects wrong types, malformed settings and excessive references', async () => {
    const form = new FormData();
    const batch = crypto.randomUUID();
    const settings = fitSettings({ prompt: 'A green boat', mode: 'edit' });
    form.set('batch', batch);
    form.set('settings', JSON.stringify(settings));
    await expect(parseBatch(send(form))).rejects.toThrow(/reference/);
    const ref = await photo();
    form.set('image', ref);
    expect(await parseBatch(send(form))).toMatchObject({ batch, settings, files: [{ type: 'image/png' }] });
    form.append('image', ref);
    await expect(parseBatch(send(form))).rejects.toThrow(/extra/);
    form.set('image', 'text');
    await expect(parseBatch(send(form))).rejects.toThrow(/Invalid/);
    form.delete('image');
    form.set('settings', '{');
    await expect(parseBatch(send(form))).rejects.toThrow(/settings/);
    await expect(parseBatch(new Request(https, { method: 'POST', body: 'data' }))).rejects.toThrow(
      /multipart/,
    );
    const over = send(form);
    over.headers.set('content-length', String(maxBatchBytes + 70_000));
    await expect(parseBatch(over)).rejects.toMatchObject({ status: 413 });
  });
});
