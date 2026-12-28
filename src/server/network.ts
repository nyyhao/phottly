import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { isIP } from 'node:net';
import { Readable } from 'node:stream';
import ipaddr from 'ipaddr.js';
import { StudioError, upstream } from './errors';
import { remoteUrl } from './providers/http';
import { readBytesWithCap } from './bytes';

type Address = { address: string; family: number };
type Resolve = (host: string) => Promise<Address[]>;

export async function publicAddress(raw: string, resolve: Resolve = (host) => lookup(host, { all: true })) {
  const url = new URL(remoteUrl(raw));
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host) || !host.includes('.') || /\.(localhost|internal|local)\.?$/i.test(host)) upstream();
  const addresses = await resolve(host);
  if (!addresses.length || !addresses.every(({ address }) => ipaddr.process(address).range() === 'unicast'))
    upstream();
  return { url, address: addresses.find((a) => a.family === 4) ?? addresses[0]! };
}

// Connect to the checked address, keeping the original hostname for TLS. Never
// forward API credentials or a signed upload body to a redirected destination.
async function transfer(
  raw: string,
  signal: AbortSignal,
  upload?: { bytes: Buffer; headers: Record<string, string> },
): Promise<Response> {
  const { url, address } = await publicAddress(raw);
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        method: upload ? 'PUT' : 'GET',
        agent: false,
        signal,
        family: address.family,
        lookup: (_hostname, _options, callback) => callback(null, address.address, address.family),
        headers: upload ? { ...upload.headers, 'Content-Length': String(upload.bytes.length) } : {},
      },
      (res) => {
        const headers = new Headers();
        for (const key of ['content-length', 'content-type', 'location']) {
          const value = res.headers[key];
          if (typeof value === 'string') headers.set(key, value);
        }
        const status = res.statusCode ?? 502;
        if (upload || status === 204 || status === 205 || status === 304) {
          res.destroy();
          resolve(new Response(null, { status, headers }));
        } else {
          resolve(new Response(Readable.toWeb(res) as ReadableStream<Uint8Array>, { status, headers }));
        }
      },
    );
    req.on('error', reject);
    req.end(upload?.bytes);
  });
}

export async function putFile(url: string, bytes: Buffer, headers: Record<string, string>) {
  const response = await transfer(url, AbortSignal.timeout(45_000), { bytes, headers });
  if (!response.ok) upstream('The provider could not store the reference image.');
}

export async function downloadOutput(url: string, cap: number, fetchFile = transfer) {
  const signal = AbortSignal.timeout(120_000);
  let current = remoteUrl(url);
  try {
    for (let redirects = 0; redirects <= 3; redirects++) {
      const response = await fetchFile(current, signal);
      if (response.ok) return await readBytesWithCap(response, cap);
      await response.body?.cancel();
      const next = response.headers.get('location');
      if (response.status < 300 || response.status >= 400 || !next) break;
      current = remoteUrl(new URL(next, current).href);
    }
  } catch (error) {
    if (error instanceof StudioError) throw error;
    throw new StudioError(503, 'The output is temporarily unavailable.');
  }
  upstream('Could not download the result from the provider.');
}
