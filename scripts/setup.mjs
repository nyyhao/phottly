import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const saas = process.argv.includes('--saas');
const file = new URL('../.env.local', import.meta.url);
const template = await readFile(
  new URL(saas ? '../packages/saas/env.example' : '../.env.example', import.meta.url),
  'utf8',
);
const secret = randomBytes(32).toString('base64url');
const variable = saas ? 'PHOTTLY_SAAS_SECRET=' : 'PHOTTLY_PASSWORD=';
const contents = template.replace(variable, variable + secret);

try {
  await writeFile(file, contents, {
    flag: 'wx',
    mode: 0o600,
  });
  console.log(
    saas
      ? 'Created .env.local with a new session secret. Follow docs/saas.md to configure accounts, generation and Stripe.'
      : 'Created .env.local. Open it privately to get your studio password. Set PHOTTLY_ORIGIN to the exact URL you will use.',
  );
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  if (saas) {
    try {
      await writeFile(new URL('../.env.saas.local', import.meta.url), contents, { flag: 'wx', mode: 0o600 });
      console.log(
        'Kept .env.local. Merge the settings from .env.saas.local into your environment when ready.',
      );
    } catch (issue) {
      if (issue.code !== 'EEXIST') throw issue;
      console.log('Kept both local files. Check your settings against packages/saas/env.example.');
    }
  } else console.log('Keeping the existing .env.local. Check the configuration before starting production.');
}
