import { defineConfig } from '@playwright/test';
import { loadEnvFile } from 'node:process';

loadEnvFile('.env.local');
const baseURL = 'http://127.0.0.1:3100';
const config = process.env;
const database = new URL(config.DATABASE_URL ?? 'http://invalid.local');
if (
  config.APP_ENV !== 'local' ||
  config.PHOTTLY_LOCAL_PREVIEW !== 'true' ||
  config.GENERATION_PROVIDERS !== 'fake' ||
  config.APP_ORIGIN !== baseURL ||
  config.GOTRUE_URL !== 'http://127.0.0.1:45671' ||
  config.S3_ENDPOINT !== 'http://127.0.0.1:45672' ||
  database.host !== '127.0.0.1:45670' ||
  database.protocol !== 'postgres:' ||
  database.pathname !== '/phottly' ||
  database.search ||
  database.hash ||
  [
    'STRIPE_SECRET_KEY',
    'PHOTTLY_MODERATION_URL',
    'DISCORD_WEBHOOK_URL',
    'EXPO_ACCESS_TOKEN',
    'TURNSTILE_SECRET_KEY',
    'REVENUECAT_WEBHOOK_SECRET',
    'R2_ENDPOINT',
  ].some((key) => config[key])
) {
  throw new Error('Browser tests require the local preview created by npm run setup.');
}
const gracefulShutdown = { signal: 'SIGTERM' as const, timeout: 10000 };
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  forbidOnly: !!process.env.CI,
  timeout: 120_000,
  expect: { timeout: 15000 },
  reporter: 'list',
  use: {
    baseURL,
    browserName: 'chromium',
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 940 },
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  webServer: [
    { command: 'npm run start', url: baseURL, reuseExistingServer: false, gracefulShutdown },
    {
      command: 'npm run worker',
      wait: { stdout: /Worker connected and looking for jobs/ },
      gracefulShutdown,
      env: { LOG_LEVEL: 'info' },
    },
  ],
});
