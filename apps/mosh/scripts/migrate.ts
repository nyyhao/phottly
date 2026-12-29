import { setTimeout as delay } from 'node:timers/promises';
import { Client } from 'pg';
import { CreateBucketCommand, HeadBucketCommand } from '@aws-sdk/client-s3';
import { kernelConfig } from '@/server/kernel/infrastructure/config';
import { identityConfig } from '@/server/contexts/identity/infrastructure/config';
import { migrateDatabase } from '@/server/kernel/infrastructure/db/migrate';
import { blobStoreConfig } from '@/server/contexts/media/infrastructure/storage/config';
import { createR2Client } from '@/server/contexts/media/infrastructure/storage/s3-client';

function checkLocal(url: string, protocols: string[], name: string) {
  const address = new URL(url);
  if (
    !protocols.includes(address.protocol) ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(address.hostname) ||
    address.search ||
    address.hash
  )
    throw new Error(`Local setup requires a loopback ${name} URL without overrides.`);
}

async function waitForAuth(endpoint: string) {
  checkLocal(endpoint, ['http:', 'https:'], 'auth');
  const deadline = Date.now() + 90_000;
  do {
    try {
      const response = await fetch(new URL('/health', endpoint), {
        signal: AbortSignal.timeout(2000),
        redirect: 'error',
      });
      await response.body?.cancel();
      if (response.ok) return;
    } catch {}
    await delay(800);
  } while (Date.now() < deadline);
  throw new Error(
    'GoTrue did not start. Check the auth logs with docker compose --env-file .env.local logs auth.',
  );
}

async function localBucket() {
  const config = blobStoreConfig();
  if (!config.S3_ENDPOINT) return;
  checkLocal(config.S3_ENDPOINT, ['http:', 'https:'], 'object storage');
  const storage = createR2Client(config);
  try {
    const bucket = { Bucket: config.R2_BUCKET };
    try {
      await storage.send(new HeadBucketCommand(bucket));
    } catch (error) {
      if (!(
        error instanceof Error &&
        '$metadata' in error &&
        (error.$metadata as { httpStatusCode?: number }).httpStatusCode === 404
      ))
        throw error;
      await storage.send(new CreateBucketCommand(bucket));
    }
  } finally {
    storage.destroy();
  }
}
async function migrate() {
  const { DATABASE_URL, APP_ENV } = kernelConfig();
  if (APP_ENV === 'local') {
    checkLocal(DATABASE_URL, ['postgres:', 'postgresql:'], 'database');
    await waitForAuth(identityConfig().GOTRUE_URL);
    await localBucket();
  }
  const db = new Client({ connectionString: DATABASE_URL });
  await db.connect();
  try {
    const { rows } = await db.query(
      "SELECT to_regclass('auth.users') AS users, to_regclass('identity.signup_policy') AS policy",
    );
    if (!rows[0].users) throw new Error('GoTrue must initialize the auth schema before running migrations.');
    await migrateDatabase(DATABASE_URL);
    if (APP_ENV === 'local' && !rows[0].policy)
      await db.query('UPDATE identity.signup_policy SET email_signup_enabled=true WHERE id');
    console.log('Database and job queue ready.');
  } finally {
    await db.end();
  }
}
migrate().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Migration failed.');
  process.exitCode = 1;
});
