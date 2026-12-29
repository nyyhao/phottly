import { createHmac } from 'node:crypto';
import type { Clock } from '@/server/kernel/application/ports';
export function signServiceRoleToken(secret: string, clock: Clock): string {
  const header = base64UrlJson({ alg: 'HS256', typ: 'JWT' });
  const nowSeconds = Math.floor(clock.now().getTime() / 1000);
  const payload = base64UrlJson({
    role: 'service_role',
    aud: 'authenticated',
    iat: nowSeconds,
    exp: nowSeconds + 60,
  });
  const signature = createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}
function base64UrlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}
