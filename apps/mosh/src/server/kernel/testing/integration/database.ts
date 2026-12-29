import { createDatabase, type Database } from '../../infrastructure/db/client';
function localDatabase() {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error('Set TEST_DATABASE_URL to the disposable local phottly_test database.');
  const url = new URL(value);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname) ||
    url.pathname !== '/phottly_test' ||
    url.search ||
    url.hash ||
    process.env.DATABASE_URL === value
  )
    throw new Error(
      'Integration tests require a separate phottly_test database on loopback with no connection overrides.',
    );
  return value;
}
export const TEST_DATABASE_URL = localDatabase();
export function connectTestDatabase(): { db: Database; close: () => Promise<void> } {
  const { db, pool } = createDatabase({
    url: TEST_DATABASE_URL,
    poolMax: 4,
    applicationName: 'phottly-integration-tests',
  });
  return { db, close: () => pool.end() };
}
