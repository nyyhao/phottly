import type { NextRequest } from 'next/server';
import { receive } from '@phottly/saas/webhook';
import { endpoint } from '@/server/api';
import { readBytesWithCap } from '@/server/bytes';
import { saasConfig } from '@/server/saas';
import { library } from '@/server/store';

// Stripe signs the exact request bytes. This route accepts no browser session as proof.
export function POST(request: NextRequest) {
  return endpoint(
    request,
    async () => {
      const config = saasConfig();
      const raw = await readBytesWithCap(request, 1_048_576);
      await receive(library(config).db, config, raw, request.headers.get('stripe-signature'));
      return Response.json({ received: true });
    },
    true,
  );
}
