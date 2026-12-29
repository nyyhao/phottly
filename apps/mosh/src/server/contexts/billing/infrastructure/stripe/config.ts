import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
export const stripeConfig = defineConfig(
  'billing.stripe',
  z
    .object({
      APP_ENV: z.enum(['local', 'staging', 'production']),
      STRIPE_SECRET_KEY: z.string().trim().min(1).optional(),
      STRIPE_WEBHOOK_SECRET: z.string().trim().min(1).optional(),
    })
    .refine((v) => Boolean(v.STRIPE_SECRET_KEY) === Boolean(v.STRIPE_WEBHOOK_SECRET), {
      message: 'Supply both Stripe keys to enable checkout and webhooks.',
    })
    .refine(
      (v) =>
        !v.STRIPE_SECRET_KEY ||
        (v.APP_ENV === 'production'
          ? /^(sk|rk)_live_/.test(v.STRIPE_SECRET_KEY)
          : /^(sk|rk)_test_/.test(v.STRIPE_SECRET_KEY)),
      { message: 'Use live Stripe credentials only for production and test credentials elsewhere.' },
    ),
);
