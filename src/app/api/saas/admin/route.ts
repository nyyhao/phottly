import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { accountActivity, administer, report } from '@phottly/saas/admin';
import { endpoint } from '@/server/api';
import { jsonBody } from '@/server/bytes';
import { account } from '@/server/saas';

const search = z.strictObject({
  action: z.literal('search'),
  query: z.string().max(254),
  page: z.number().int().min(0).max(1_000_000),
});

export function GET(request: NextRequest) {
  return endpoint(
    request,
    () => {
      const { db, config, member } = account(request);
      const params = request.nextUrl.searchParams;
      if (params.has('user')) {
        const user = z.uuid().parse(params.get('user'));
        const before = z.coerce
          .number()
          .int()
          .positive()
          .optional()
          .parse(params.get('before') ?? undefined);
        return Response.json(accountActivity(db, config, member, user, before));
      }
      return Response.json(report(db, config, member, '', 0));
    },
    true,
  );
}
export function POST(request: NextRequest) {
  return endpoint(
    request,
    async () => {
      const { db, config, member } = account(request);
      const body = await jsonBody(request);
      // Keep email searches out of URLs and access logs.
      const input = search.safeParse(body);
      if (input.success) return Response.json(report(db, config, member, input.data.query, input.data.page));
      administer(db, config, member, body);
      return Response.json({ ok: true });
    },
    true,
  );
}
