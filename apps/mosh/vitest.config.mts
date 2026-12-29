import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
const alias = { '@': fileURLToPath(new URL('./src', import.meta.url)) };
export default defineConfig({
  plugins: [react()],
  resolve: { alias },
  test: {
    restoreMocks: true,
    projects: [
      {
        extends: true,
        test: {
          name: 'web',
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: [
            'src/server/**',
            'src/modes/[!_]*/*.test.ts',
            'src/modes/[!_]*/server/**',
            'src/modes/_registry/**',
          ],
          setupFiles: ['./vitest.setup.ts'],
          testTimeout: 20000,
        },
      },
      {
        extends: true,
        test: {
          name: 'server',
          environment: 'node',
          include: [
            'src/server/**/*.test.ts',
            'src/modes/[!_]*/*.test.ts',
            'src/modes/[!_]*/server/**/*.test.ts',
            'src/modes/_registry/**/*.test.ts',
          ],
          exclude: ['src/server/**/*.integration.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          environment: 'node',
          include: ['src/server/**/*.integration.test.ts'],
          globalSetup: ['./src/server/kernel/testing/integration/global-setup.ts'],
          fileParallelism: false,
          testTimeout: 30000,
          hookTimeout: 60000,
        },
      },
    ],
  },
});
