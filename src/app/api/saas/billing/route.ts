import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { checkout, portal, statement } from '@phottly/saas/checkout';
import { displayedOffer } from '@phottly/saas/config';
import { endpoint } from '@/server/api';
import { jsonBody } from '@/server/bytes';
import { account, salesConfig } from '@/server/saas';
import { rateLimit } from '@phottly/saas/database';

export function GET(request: NextRequest) {
  return endpoint(
    request,
    async () => {
      const { db, config, member } = account(request);
      const cursor = request.nextUrl.searchParams.get('before');
      return Response.json(
        await statement(
          db,
          salesConfig(config),
          member,
          cursor ? z.coerce.number().int().positive().parse(cursor) : undefined,
        ),
      );
    },
    true,
  );
}

const input = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('checkout'), offer: displayedOffer }),
  z.strictObject({ action: z.literal('portal') }),
]);

export function POST(request: NextRequest) {
  return endpoint(
    request,
    async () => {
      const { db, config, member } = account(request);
      rateLimit(db, member.id, 'billing');
      const operation = input.parse(await jsonBody(request));
      return Response.json(
        operation.action === 'checkout'
          ? await checkout(db, salesConfig(config), member, operation.offer)
          : await portal(db, config, member),
      );
    },
    true,
  );
}
