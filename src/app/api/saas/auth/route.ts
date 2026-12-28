import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { sendCode, redeem, sessionSeconds } from '@phottly/saas/accounts';
import { emailAddress } from '@phottly/saas/config';
import { endpoint } from '@/server/api';
import { accountCookie } from '@/server/auth';
import { jsonBody } from '@/server/bytes';
import { sameSite } from '@/server/saas';

const input = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('request'), email: emailAddress }),
  z.strictObject({ action: z.literal('verify'), challenge: z.uuid(), code: z.string().regex(/^\d{8}$/) }),
]);
export function POST(request: NextRequest) {
  return endpoint(
    request,
    async () => {
      const { db, config, secure } = sameSite(request);
      const body = input.parse(await jsonBody(request));
      if (body.action === 'request') return Response.json(await sendCode(db, config, body.email));
      const token = redeem(db, config, body.challenge, body.code);
      const response = NextResponse.json({ ok: true });
      response.cookies.set(accountCookie, token, {
        httpOnly: true,
        secure,
        sameSite: 'strict',
        maxAge: sessionSeconds,
        path: '/',
      });
      return response;
    },
    true,
  );
}
