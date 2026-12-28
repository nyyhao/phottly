import { z } from 'zod';
import { ServiceError } from './database';
import type { Rates } from './shared';

export const emailAddress = z.string().trim().max(254).toLowerCase().pipe(z.email());
const rate = z.number().int().min(0).max(100_000);
const rates = z.strictObject({
  image: rate.default(1),
  videoSecond: rate.default(3),
  models: z.record(z.string().regex(/^[a-zA-Z0-9._:/-]{1,140}$/), rate).default({}),
});
const offer = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  name: z.string().trim().min(1).max(48),
  kind: z.enum(['pack', 'monthly']),
  credits: z.number().int().min(1).max(10_000_000),
  price: z.string().regex(/^price_[a-zA-Z0-9]{1,120}$/),
});
export const displayedOffer = offer.omit({ price: true }).extend({
  amount: z.number().int().positive(),
  currency: z.string().regex(/^[a-z]{3}$/),
});
const catalog = z
  .array(offer)
  .max(12)
  .refine(
    (items) =>
      new Set(items.map((item) => item.id)).size === items.length &&
      new Set(items.map((item) => item.price)).size === items.length,
  );
export type Product = z.infer<typeof offer>;
export type Billing = { key: string; secret: string; live: boolean; products: Product[] };
export type Config = {
  secret: string;
  origin: string;
  admins: string[];
  resend: string;
  from: string;
  signup: 'open' | 'closed';
  welcome: number;
  rates: Rates;
  billing: Billing | null;
};

export const paidMode = () => process.env.PHOTTLY_MODE?.trim() === 'saas';
export const studioMode = () => ['', 'studio'].includes(process.env.PHOTTLY_MODE?.trim() ?? '');

function readBilling(env: NodeJS.ProcessEnv): Billing | null {
  const key = env.STRIPE_SECRET_KEY?.trim();
  const secret = env.STRIPE_WEBHOOK_SECRET?.trim();
  const products = catalog.parse(JSON.parse(env.PHOTTLY_OFFERS?.trim() || '[]'));
  if (!key && !secret && !products.length) return null;
  if (!key || !/^[sr]k_(test|live)_/.test(key) || !secret?.startsWith('whsec_') || secret.length < 20)
    throw new Error();
  return { key, secret, live: /^[sr]k_live_/.test(key), products };
}

export function configuration(env = process.env): Config {
  try {
    if (env.PHOTTLY_MODE?.trim() !== 'saas') throw new Error();
    const url = new URL(env.PHOTTLY_ORIGIN ?? '');
    const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
    if (
      (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== '/'
    )
      throw new Error();
    const billing = readBilling(env);
    if (billing?.live && (local || url.protocol !== 'https:')) throw new Error();
    return {
      origin: url.origin,
      secret: z.string().trim().min(32).max(512).parse(env.PHOTTLY_SAAS_SECRET),
      admins: z.array(emailAddress).min(1).parse(env.PHOTTLY_ADMIN_EMAILS?.split(',')),
      from: emailAddress.parse(env.PHOTTLY_MAIL_FROM),
      resend: z.string().trim().min(1).parse(env.RESEND_API_KEY),
      signup: z.enum(['closed', 'open']).parse(env.PHOTTLY_REGISTRATION?.trim() || 'closed'),
      welcome: z.coerce
        .number()
        .int()
        .min(0)
        .max(100_000)
        .parse(env.PHOTTLY_WELCOME_CREDITS || '0'),
      rates: rates.parse(JSON.parse(env.PHOTTLY_RATES?.trim() || '{}')),
      billing,
    };
  } catch {
    throw new ServiceError(503, 'SaaS setup is incomplete. Check your server configuration.');
  }
}
