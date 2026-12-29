import { expect, it } from 'vitest';
import { previewEnabled } from './local-preview';
const local = {
  PHOTTLY_LOCAL_PREVIEW: 'true',
  APP_ENV: 'local',
  GENERATION_PROVIDERS: 'fake',
  DATABASE_URL: 'postgres://localhost/phottly',
  GOTRUE_URL: 'http://127.0.0.1',
  S3_ENDPOINT: 'http://127.0.0.1',
};
it('requires explicit opt-in even on loopback', () => {
  expect(previewEnabled({ ...local, PHOTTLY_LOCAL_PREVIEW: undefined })).toBe(false);
  expect(previewEnabled(local)).toBe(true);
});
it.each([
  { APP_ENV: 'production' },
  { GENERATION_PROVIDERS: 'live' },
  { STRIPE_SECRET_KEY: 'configured' },
  { REVENUECAT_WEBHOOK_SECRET: 'configured' },
  { DATABASE_URL: 'postgres://db.example.org/phottly' },
  { DATABASE_URL: 'postgres://localhost/phottly?host=db.example.org' },
  { GOTRUE_URL: 'https://auth.example.org' },
  { S3_ENDPOINT: 'https://storage.example.org' },
])('keeps test grants away from live installs', (overrides) => {
  expect(() => previewEnabled({ ...local, ...overrides })).toThrow('Local preview');
});
