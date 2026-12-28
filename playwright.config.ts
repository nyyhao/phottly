import { defineConfig } from '@playwright/test';
import { providers } from './src/lib/catalog';

const port = 33197;
const baseURL = 'http://127.0.0.1:' + port;
const keys = Object.fromEntries(Object.values(providers).map(({ key }) => [key, '']));

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL,
    browserName: 'chromium',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  webServer: {
    command: `node --import ./tests/e2e/provider.mjs node_modules/next/dist/bin/next start -H 127.0.0.1 -p ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    env: {
      ...keys,
      PHOTTLY_ORIGIN: baseURL,
      PHOTTLY_PASSWORD: 'browser-test-'.repeat(2),
      PHOTTLY_MODERATION_URL: '',
      PHOTTLY_MODERATION_KEY: '',
      NEXT_TELEMETRY_DISABLED: '1',
    },
  },
});
