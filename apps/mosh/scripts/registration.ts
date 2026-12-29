import { Client } from 'pg';
import { kernelConfig } from '@/server/kernel/infrastructure/config';
async function registration() {
  const action = process.argv[2] ?? 'status';
  if (process.argv.length > 3 || !['status', 'open', 'close'].includes(action))
    throw new Error('Choose status, open or close.');
  const { APP_ENV, DATABASE_URL } = kernelConfig();
  if (
    action === 'open' &&
    APP_ENV !== 'local' &&
    (!process.env.TURNSTILE_SECRET_KEY?.trim() || !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim())
  )
    throw new Error('Set both Turnstile keys before opening email signup.');
  const db = new Client({ connectionString: DATABASE_URL });
  await db.connect();
  try {
    const result =
      action === 'status'
        ? await db.query('SELECT email_signup_enabled FROM identity.signup_policy WHERE id')
        : await db.query(
            'UPDATE identity.signup_policy SET email_signup_enabled=$1,updated_at=now() WHERE id RETURNING email_signup_enabled',
            [action === 'open'],
          );
    if (result.rowCount !== 1) throw new Error('Run database migrations first.');
    console.log(`Email signup is ${result.rows[0].email_signup_enabled ? 'open' : 'closed'} (${APP_ENV}).`);
  } finally {
    await db.end();
  }
}
registration().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Cannot read signup policy.');
  process.exitCode = 1;
});
