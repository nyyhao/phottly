import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { endpoint } from '@/server/api';
import { login, logout, session } from '@/server/auth';
import { jsonBody } from '@/server/bytes';

export function GET(request: NextRequest) {
  return endpoint(request, () => Response.json(session(request)), true);
}
export function POST(request: NextRequest) {
  return endpoint(
    request,
    async () => {
      const { password } = z.strictObject({ password: z.string().max(512) }).parse(await jsonBody(request));
      return login(request, password);
    },
    true,
  );
}
export function DELETE(request: NextRequest) {
  return endpoint(request, () => logout(request), true);
}
