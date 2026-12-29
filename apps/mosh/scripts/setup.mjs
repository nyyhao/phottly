import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const value = () => randomBytes(32).toString('hex');
const postgres = value();
const local = {
  APP_ENV: 'local',
  APP_ORIGIN: 'http://127.0.0.1:3100',
  POSTGRES_PASSWORD: postgres,
  DATABASE_URL: `postgres://phottly:${postgres}@127.0.0.1:45670/phottly`,
  GOTRUE_URL: 'http://127.0.0.1:45671',
  SUPABASE_JWT_SECRET: value(),
  R2_ACCOUNT_ID: 'local',
  R2_ACCESS_KEY: randomBytes(10).toString('hex'),
  R2_SECRET_KEY: value(),
  R2_BUCKET: 'phottly',
  S3_ENDPOINT: 'http://127.0.0.1:45672',
  S3_FORCE_PATH_STYLE: 'true',
  MODERATION_HMAC_SECRET: value(),
  GENERATION_PROVIDERS: 'fake',
  PHOTTLY_LOCAL_PREVIEW: 'true',
  TEST_DATABASE_URL: `postgres://phottly:${postgres}@127.0.0.1:45670/phottly_test`,
  TEST_GOTRUE_URL: 'http://127.0.0.1:45673',
  TEST_GOTRUE_JWT_SECRET: value(),
};
const filename = fileURLToPath(new URL('../.env.local', import.meta.url));
const content = Object.entries(local)
  .map(([key, v]) => `${key}=${v}`)
  .join('\n');
try {
  writeFileSync(filename, content + '\n', { flag: 'wx', mode: 0o600 });
  console.log('Created .env.local with random credentials for local services.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('Keeping your existing .env.local.');
}
