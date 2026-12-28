import type { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { configuration } from '@phottly/saas/config';
import { initialize } from '@phottly/saas/database';
import { memberFor, redeem, sendCode } from '@phottly/saas/accounts';
import { temporaryLibrary } from './helpers';

export const owner = 'admin@example.org';
export const customer = 'member@example.org';
export const products = [
  { id: 'top-up', price: 'price_topup', credits: 100, kind: 'pack', name: 'Top up' },
  { id: 'plus', price: 'price_plus', credits: 400, kind: 'monthly', name: 'Plus' },
];

export function options(overrides: Record<string, string> = {}) {
  return configuration({
    NODE_ENV: 'test',
    PHOTTLY_MODE: 'saas',
    PHOTTLY_REGISTRATION: 'open',
    PHOTTLY_ORIGIN: 'https://studio.example.org',
    PHOTTLY_SAAS_SECRET: randomUUID(),
    PHOTTLY_ADMIN_EMAILS: owner,
    PHOTTLY_MAIL_FROM: 'studio@example.org',
    RESEND_API_KEY: 'email-fixture',
    PHOTTLY_WELCOME_CREDITS: '20',
    PHOTTLY_OFFERS: JSON.stringify(products),
    STRIPE_SECRET_KEY: ['sk', 'test', 'fixture'].join('_'),
    STRIPE_WEBHOOK_SECRET: 'whsec_' + randomUUID(),
    ...overrides,
  });
}
export async function challengeFor(db: DatabaseSync, config: ReturnType<typeof options>, email: string) {
  let code = '';
  const result = await sendCode(db, config, email, async (_url, init) => {
    const data = JSON.parse(String(init?.body));
    code = data.text.match(/\d{8}/)?.[0] ?? '';
    return Response.json({});
  });
  return { challenge: result.challenge, code };
}

export async function signIn(db: DatabaseSync, config: ReturnType<typeof options>, email: string) {
  const { code, challenge } = await challengeFor(db, config, email);
  const token = redeem(db, config, challenge, code);
  return { token, user: memberFor(db, config, token)! };
}

export async function business() {
  const temp = temporaryLibrary();
  const db = temp.store.db;
  initialize(db);
  const config = options();
  const admin = await signIn(db, config, owner);
  const member = await signIn(db, config, customer);
  const a = temp.store.forMember({ account: admin.user.id, rates: config.rates });
  const b = temp.store.forMember({ account: member.user.id, rates: config.rates });
  return { ...temp, db, config, admin, member, a, b };
}
