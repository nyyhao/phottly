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
  webServer: ['provider', 'saas'].map((fixture, index) => ({
    command: `node --import ./tests/e2e/${fixture}.mjs node_modules/next/dist/bin/next start -H 127.0.0.1 -p ${port + index}`,
    url: 'http://127.0.0.1:' + (port + index),
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM' as const, timeout: 5000 },
    env: {
      ...keys,
      PHOTTLY_ORIGIN: 'http://127.0.0.1:' + (port + index),
      PHOTTLY_MODE: fixture === 'saas' ? 'saas' : 'studio',
      PHOTTLY_PASSWORD: 'browser-test-'.repeat(2),
      PHOTTLY_MODERATION_URL: '',
      PHOTTLY_MODERATION_KEY: '',
      NEXT_TELEMETRY_DISABLED: '1',
    },
  })),
});
