import { defineConfig } from 'drizzle-kit';
export default defineConfig({
  dialect: 'postgresql',
  schema: [
    './src/server/kernel/infrastructure/db/schema.ts',
    './src/server/contexts/*/infrastructure/db/schema.ts',
  ],
  out: './src/server/kernel/infrastructure/db/migrations',
  schemaFilter: [
    'kernel',
    'identity',
    'accounts',
    'billing',
    'credits',
    'rewards',
    'media',
    'personas',
    'generation',
    'workflows',
    'moderation',
    'notifications',
  ],
  migrations: { schema: 'drizzle', table: 'migrations' },
});
