import { Client } from 'pg';
import { kernelConfig } from '@/server/kernel/infrastructure/config';
async function grant() {
  const email = process.argv[2]?.trim();
  if (!email || process.argv.length !== 3) throw new Error('Run npm run admin -- <verified account email>.');
  const db = new Client({ connectionString: kernelConfig().DATABASE_URL });
  await db.connect();
  try {
    const result = await db.query(
      `SELECT id FROM auth.users WHERE lower(email)=lower($1) AND email_confirmed_at IS NOT NULL AND deleted_at IS NULL AND (banned_until IS NULL OR banned_until < now())`,
      [email],
    );
    if (result.rowCount !== 1) throw new Error('Expected one active, confirmed account.');
    await db.query(
      `INSERT INTO identity.user_roles(user_id,role) VALUES($1,'admin') ON CONFLICT(user_id) DO UPDATE SET role='admin'`,
      [result.rows[0].id],
    );
    console.log('Admin access granted. Refresh the studio.');
  } finally {
    await db.end();
  }
}
grant().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Failed to grant access.');
  process.exitCode = 1;
});
