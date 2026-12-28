import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const file = new URL('../.env.local', import.meta.url);
const template = await readFile(new URL('../.env.example', import.meta.url), 'utf8');
const secret = randomBytes(32).toString('base64url');

try {
  await writeFile(file, template.replace('PHOTTLY_PASSWORD=', 'PHOTTLY_PASSWORD=' + secret), {
    flag: 'wx',
    mode: 0o600,
  });
  console.log(
    'Created .env.local. Open it privately to get your studio password. Set PHOTTLY_ORIGIN to the exact URL you will use.',
  );
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log(
    'Keeping the existing .env.local. Check PHOTTLY_ORIGIN and PHOTTLY_PASSWORD before starting production.',
  );
}
