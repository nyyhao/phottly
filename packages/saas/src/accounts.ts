import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { type Config, emailAddress } from './config';
import { change } from './credits';
import { ServiceError, transaction } from './database';
import type { Member } from './shared';

export const sessionSeconds = 7 * 86400;
const minute = 60_000;
const codeLife = 10 * minute;

function hash(secret: string, input: string) {
  return createHmac('sha256', secret).update(input).digest('hex');
}

export async function sendCode(db: DatabaseSync, config: Config, input: string, transport = fetch) {
  const email = emailAddress.parse(input);
  const challenge = randomUUID();
  const code = String(randomInt(100_000_000)).padStart(8, '0');
  const now = Date.now();
  transaction(db, () => {
    db.prepare('DELETE FROM challenges WHERE created<=?').run(now - codeLife);
    const total = db.prepare('SELECT count(*) AS n FROM challenges WHERE created>?').get(now - minute);
    const recent = db
      .prepare('SELECT count(*) AS n, max(created) AS latest FROM challenges WHERE email=?')
      .get(email);
    if (
      Number(total?.n) >= 60 ||
      Number(recent?.n) >= 5 ||
      (recent?.latest && Number(recent.latest) > now - minute)
    )
      throw new ServiceError(429, 'Too many codes requested. Wait a minute before trying again.');
    db.prepare('INSERT INTO challenges(id,email,digest,created) VALUES(?,?,?,?)').run(
      challenge,
      email,
      hash(config.secret, 'code:' + challenge + ':' + code),
      now,
    );
  });
  const allowed =
    config.signup === 'open' ||
    config.admins.includes(email) ||
    db.prepare('SELECT 1 FROM accounts WHERE email=?').get(email);
  if (allowed) {
    try {
      const response = await transport('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
        headers: { Authorization: 'Bearer ' + config.resend, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: config.from,
          to: [email],
          subject: 'Your Phottly sign-in code',
          text: `Enter ${code} at ${config.origin} to sign in to Phottly. This code expires in 10 minutes. If you did not request it, ignore this message. Never share your code.`,
        }),
      });
      await response.body?.cancel();
      if (!response.ok) throw new Error();
    } catch {
      db.prepare('UPDATE challenges SET used=1 WHERE id=?').run(challenge);
      throw new ServiceError(503, 'Email delivery is unavailable. Try again in a minute.');
    }
  }
  return { challenge };
}

export function redeem(db: DatabaseSync, config: Config, challenge: string, code: string) {
  const now = Date.now();
  const token = transaction(db, () => {
    const row = db
      .prepare('SELECT email,digest FROM challenges WHERE id=? AND used=0 AND created>? AND attempts<5')
      .get(challenge, now - codeLife);
    if (!row) return null;
    const digest = hash(config.secret, 'code:' + challenge + ':' + code);
    if (!timingSafeEqual(Buffer.from(String(row.digest)), Buffer.from(digest))) {
      db.prepare('UPDATE challenges SET attempts=attempts+1 WHERE id=?').run(challenge);
      return null;
    }
    const email = String(row.email);
    db.prepare('UPDATE challenges SET used=1 WHERE email=?').run(email);
    const existing = db.prepare('SELECT id FROM accounts WHERE email=?').get(email);
    const account = existing ? String(existing.id) : randomUUID();
    if (!existing) {
      if (config.signup === 'closed' && !config.admins.includes(email)) return null;
      db.prepare('INSERT INTO accounts(id,email,joined) VALUES(?,?,?)').run(account, email, now);
      if (config.welcome)
        change(db, {
          account,
          delta: config.welcome,
          kind: 'welcome',
          event: 'join:' + account,
          label: 'Welcome credits',
        });
    }
    const value = randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM logins WHERE expires<=?').run(now);
    db.prepare('INSERT INTO logins(digest, account, expires, admin) VALUES (?,?,?,?)').run(
      hash(config.secret, 'session:' + value),
      account,
      now + sessionSeconds * 1000,
      Number(config.admins.includes(email)),
    );
    return value;
  });
  if (!token) throw new ServiceError(401, 'This code is incorrect or expired. Request a new code if needed.');
  return token;
}

export function memberFor(db: DatabaseSync, config: Config, token?: string): Member | undefined {
  if (!token) return;
  const row = db
    .prepare(
      `SELECT a.id,a.email,a.balance,a.suspended,a.customer,l.admin FROM logins l
    JOIN accounts a ON l.account=a.id WHERE l.digest=? AND l.expires>?`,
    )
    .get(hash(config.secret, 'session:' + token), Date.now());
  if (!row) return;
  return {
    id: String(row.id),
    email: String(row.email),
    admin: !!row.admin && config.admins.includes(String(row.email)),
    suspended: !!row.suspended,
    balance: Number(row.balance),
    customer: !!row.customer,
  };
}

export function revoke(db: DatabaseSync, config: Config, token?: string) {
  if (token) db.prepare('DELETE FROM logins WHERE digest=?').run(hash(config.secret, 'session:' + token));
}
