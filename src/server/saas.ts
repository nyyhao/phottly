import type { NextRequest } from 'next/server';
import { configuration, paidMode, type Config } from '@phottly/saas/config';
import { memberFor } from '@phottly/saas/accounts';
import { providerIds, providers } from '@/lib/catalog';
import { availableModels } from '@/lib/studio';
import { accountCookie, checkAccount, checkOrigin } from './auth';
import { StudioError } from './errors';
import { library } from './store';

export function saasConfig() {
  if (!paidMode()) throw new StudioError(404, 'This feature is disabled.');
  return configuration();
}

// Keep the portal and existing subscriptions accessible when generation is disabled.
export function salesConfig(config: Config, env: Record<string, string | undefined> = process.env): Config {
  if (!config.billing?.products.length) return config;
  const enabled = providerIds.some(
    (id) =>
      !!env[providers[id].key]?.trim() &&
      (availableModels(id, 'image', config.rates).length ||
        availableModels(id, 'video', config.rates).length),
  );
  return enabled ? config : { ...config, billing: { ...config.billing, products: [] } };
}

export function sameSite(request: NextRequest) {
  const config = saasConfig();
  const origin = checkOrigin(request);
  if (!origin) throw new StudioError(403, 'Check the configured studio URL.');
  return { config, secure: origin.secure, db: library(config).db };
}

export function account(request: NextRequest) {
  const { config, db } = sameSite(request);
  const member = memberFor(db, config, request.cookies.get(accountCookie)?.value);
  if (!member) throw new StudioError(401, 'Sign in to continue.');
  checkAccount(request, member.id);
  return { db, member, config };
}
