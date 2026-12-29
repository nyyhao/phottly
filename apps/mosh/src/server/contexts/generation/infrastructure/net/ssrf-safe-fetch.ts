const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127(?:\.\d+){0,2}\.\d+$/,
  /^10(?:\.\d+){0,2}\.\d+$/,
  /^192\.168(?:\.\d+){0,1}\.\d+$/,
  /^172\.(1[6-9]|2\d|3[01])(?:\.\d+){0,1}\.\d+$/,
  /^169\.254(?:\.\d+){0,1}\.\d+$/,
  /^::1$/,
  /^fe80:/i,
  /^fc00:/i,
  /^fd00:/i,
  /^::ffff:127\./i,
  /^::ffff:10\./i,
  /^::ffff:192\.168\./i,
  /^::ffff:172\.(1[6-9]|2\d|3[01])\./i,
  /^::ffff:169\.254\./i,
  /^fec0:/i,
  /^0\.0\.0\.0$/,
  /^::$/,
];
function normalizeHostname(hostname: string): string {
  return hostname.trim().toLowerCase();
}
function isPrivateOrLoopback(hostname: string): boolean {
  return PRIVATE_HOST_PATTERNS.some((pattern) => pattern.test(hostname));
}
function ipv4ToOctets(value: string): number[] | null {
  const parts = value.split('.');
  if (parts.length !== 4) return null;
  const octets = parts.map((part) => Number(part));
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return octets;
}
function isPublicIpv4(value: string): boolean {
  const octets = ipv4ToOctets(value);
  if (!octets) return false;
  const [a, b, c] = octets;
  if (a === 0) return false;
  if (a === 10) return false;
  if (a === 127) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 0 && c === 0) return false;
  if (a === 192 && b === 0 && c === 2) return false;
  if (a === 192 && b === 88 && c === 99) return false;
  if (a === 192 && b === 168) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a === 198 && b === 51 && c === 100) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  if (a >= 224) return false;
  return true;
}
function ipv6ToBytes(value: string): number[] | null {
  let address = value.toLowerCase().split('%')[0]!;
  const dotted = /^(.*:)(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(address);
  if (dotted) {
    const octets = ipv4ToOctets(dotted[2]!);
    if (!octets) return null;
    const hi = ((octets[0]! << 8) | octets[1]!).toString(16);
    const lo = ((octets[2]! << 8) | octets[3]!).toString(16);
    address = `${dotted[1]}${hi}:${lo}`;
  }
  const halves = address.split('::');
  if (halves.length > 2) return null;
  const toHextets = (part: string): number[] | null => {
    if (!part) return [];
    const out: number[] = [];
    for (const piece of part.split(':')) {
      if (!/^[0-9a-f]{1,4}$/.test(piece)) return null;
      out.push(parseInt(piece, 16));
    }
    return out;
  };
  const head = toHextets(halves[0]!);
  const tail = halves.length === 2 ? toHextets(halves[1]!) : [];
  if (!head || !tail) return null;
  let hextets: number[];
  if (halves.length === 2) {
    const fill = 8 - head.length - tail.length;
    if (fill < 0) return null;
    hextets = [...head, ...Array<number>(fill).fill(0), ...tail];
  } else {
    hextets = head;
  }
  if (hextets.length !== 8) return null;
  return hextets.flatMap((hextet) => [(hextet >> 8) & 0xff, hextet & 0xff]);
}
function isPublicIpv6(value: string): boolean {
  const bytes = ipv6ToBytes(value);
  if (!bytes) return false;
  const embeddedV4 = (start: number) => bytes.slice(start, start + 4).join('.');
  const zeroThrough = (end: number) => bytes.slice(0, end).every((byte) => byte === 0);
  if (bytes.every((byte) => byte === 0)) return false;
  if (zeroThrough(15) && bytes[15] === 1) return false;
  if (zeroThrough(10) && bytes[10] === 0xff && bytes[11] === 0xff) {
    return isPublicIpv4(embeddedV4(12));
  }
  if (zeroThrough(12)) {
    return isPublicIpv4(embeddedV4(12));
  }
  if (
    bytes[0] === 0x00 &&
    bytes[1] === 0x64 &&
    bytes[2] === 0xff &&
    bytes[3] === 0x9b &&
    bytes.slice(4, 12).every((b) => b === 0)
  ) {
    return isPublicIpv4(embeddedV4(12));
  }
  if (bytes[0] === 0x20 && bytes[1] === 0x02) {
    return isPublicIpv4(embeddedV4(2));
  }
  if ((bytes[0]! & 0xfe) === 0xfc) return false;
  if (bytes[0] === 0xfe && (bytes[1]! & 0xc0) === 0x80) return false;
  if (bytes[0] === 0xfe && (bytes[1]! & 0xc0) === 0xc0) return false;
  if (bytes[0] === 0xff) return false;
  if (bytes[0] === 0x01 && bytes[1] === 0x00 && bytes.slice(2, 8).every((b) => b === 0)) return false;
  if (bytes[0] === 0x20 && bytes[1] === 0x01 && bytes[2] === 0x0d && bytes[3] === 0xb8) return false;
  return true;
}
function isPublicIpAddress(value: string, family: number): boolean {
  if (family === 4) return isPublicIpv4(value);
  if (family === 6) return isPublicIpv6(value);
  return false;
}
export type DnsLookupResult = {
  readonly address: string;
  readonly family: number;
};
export type DnsLookup = (hostname: string) => Promise<readonly DnsLookupResult[]>;
export async function defaultDnsLookup(hostname: string): Promise<readonly DnsLookupResult[]> {
  const dns = await import('node:dns/promises');
  return dns.lookup(hostname, { all: true });
}
export async function validatePublicRemoteUrl(
  urlString: string,
  lookup: DnsLookup = defaultDnsLookup,
): Promise<URL | null> {
  let parsed: URL;
  try {
    parsed = new URL(urlString.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (parsed.username || parsed.password) return null;
  const port = parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80;
  if (port !== 80 && port !== 443) return null;
  const hostname = normalizeHostname(parsed.hostname).replace(/^\[|\]$/g, '');
  if (!hostname) return null;
  if (isPrivateOrLoopback(hostname)) return null;
  if (hostname.endsWith('.localhost') || hostname.endsWith('.internal') || hostname.endsWith('.local')) {
    return null;
  }
  const { isIP } = await import('node:net');
  const literalFamily = isIP(hostname);
  if (literalFamily !== 0) {
    return isPublicIpAddress(hostname, literalFamily) ? parsed : null;
  }
  let addresses: readonly DnsLookupResult[];
  try {
    addresses = await lookup(hostname);
  } catch {
    return null;
  }
  if (addresses.length === 0) return null;
  if (!addresses.every((entry) => isPublicIpAddress(entry.address, entry.family))) return null;
  return parsed;
}
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
export async function fetchWithValidatedRedirects(
  initialUrl: string,
  fetchImpl: FetchLike,
  lookup: DnsLookup,
  init?: RequestInit,
  maxRedirects = 3,
): Promise<Response> {
  const firstValid = await validatePublicRemoteUrl(initialUrl, lookup);
  if (!firstValid) {
    throw new Error('Blocked URL: refused by SSRF validation');
  }
  let currentUrl = firstValid.toString();
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const response = await fetchImpl(currentUrl, { ...init, redirect: 'manual' });
    if (response.status < 300 || response.status >= 400) {
      return response;
    }
    const location = response.headers.get('location');
    if (!location) {
      return response;
    }
    const nextAbsolute = new URL(location, currentUrl).toString();
    const validatedNext = await validatePublicRemoteUrl(nextAbsolute, lookup);
    if (!validatedNext) {
      throw new Error('Blocked redirect to a disallowed host');
    }
    currentUrl = validatedNext.toString();
  }
  throw new Error('Too many redirects');
}
export async function readBytesWithCap(response: Response, maxBytes: number): Promise<Uint8Array | null> {
  if (!response.body) return null;
  const declaredLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}
