import { isIP } from 'node:net';
import type { NextRequest } from 'next/server';

export function trustedClientIp(
  headers: Pick<Headers, 'get'>,
  header = process.env.TRUSTED_IP_HEADER,
): string | null {
  if (!header || !['x-real-ip', 'cf-connecting-ip', 'x-forwarded-for'].includes(header)) return null;
  const ip = headers.get(header)?.trim();
  return ip && isIP(ip) ? ip : null;
}
export function resolveClientIp(request: NextRequest): string | null {
  return trustedClientIp(request.headers);
}
