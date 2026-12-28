import { expect, test, type Page } from '@playwright/test';

const password = 'browser-test-'.repeat(2);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function unlock(page: Page) {
  await page.goto('/');
  await page.getByLabel('Studio password').fill(password);
  await button(page, 'Unlock studio').click();
  await expect(page.getByRole('group', { name: 'Mode', exact: true })).toBeVisible();
}

async function connect(page: Page) {
  await button(page, 'Connections').click();
  await page.getByRole('button', { name: /Google AI Add key/ }).click();
  await page.locator('input[name=key]').fill('browser-fixture');
  await button(page, 'Use key for this tab').click();
  await expect(page.getByText('Provider rates apply')).toBeVisible();
}

test('protects the library and expires access on lock', async ({ page }) => {
  const first = (await page.request.get('/')).headers()['content-security-policy'];
  const second = (await page.request.get('/')).headers()['content-security-policy'];
  expect(first).toContain("'strict-dynamic'");
  expect(first).not.toBe(second);
  expect(first?.split(';').find((item) => item.includes('script-src'))).not.toContain("'unsafe-inline'");
  const result = await page.request.get('/api/jobs');
  expect(result.status()).toBe(401);
  expect(result.headers()['cache-control']).toContain('no-store');
  await page.goto('/');
  await page.getByLabel('Studio password').fill('incorrect');
  await button(page, 'Unlock studio').click();
  await expect(page.locator('.error[role=alert]')).toHaveText('Incorrect studio password.');
  await unlock(page);
  const session = (await page.context().cookies()).find((cookie) => cookie.name === 'phottly-session');
  expect(session).toMatchObject({ httpOnly: true, sameSite: 'Strict' });
  expect((await page.request.get('/api/jobs')).status()).toBe(200);
  expect((await page.request.post('/api/jobs')).status()).toBe(403);
  const other = await page.context().newPage();
  await other.goto('/');
  await expect(button(other, 'Connections')).toBeVisible();
  await button(page, 'Lock studio').click();
  await expect(other.getByLabel('Studio password')).toBeVisible();
  await other.close();
  await expect(page.getByLabel('Studio password')).toBeVisible();
  expect((await page.request.get('/api/jobs')).status()).toBe(401);
});

test('exposes six modes and requires appropriate inputs', async ({ page }) => {
  await unlock(page);
  const choices = page.getByRole('group', { name: 'Mode', exact: true }).getByRole('button');
  expect(await choices.allTextContents()).toEqual([
    'Free mode',
    'Selfies',
    'Photoshoot',
    'Video',
    'Edit',
    'Remix',
  ]);
  await button(page, 'Generate image').click();
  await expect(page.locator('.error[role=alert]')).toContainText('Write a prompt');
  for (const mode of ['Selfies', 'Photoshoot', 'Edit', 'Remix']) {
    await button(page, mode).click();
    await button(page, mode === 'Photoshoot' ? 'Generate 3 images' : 'Generate image').click();
    await expect(page.locator('.error[role=alert]')).toContainText('reference image');
  }
  await button(page, 'Bold').click();
  await expect(button(page, 'Bold')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Video').click();
  await expect(page.getByRole('combobox', { name: 'Duration' })).toBeEnabled();
  await page.locator('.model-button').click();
  await page.getByRole('combobox', { name: 'Provider' }).selectOption('fal');
  await page.getByLabel('Search models').fill('Veo 3.1 Fast');
  await page.getByRole('button', { name: /Veo 3.1 Fast.*fal/ }).click();
  await page.getByRole('combobox', { name: 'Resolution' }).selectOption('1080p');
  await expect(page.getByRole('combobox', { name: 'Duration' })).toHaveValue('8');
  await button(page, 'Expand prompt').click();
  await page.getByLabel('Expanded prompt').fill('Light crosses the lake');
  await page.keyboard.press('Control+Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await button(page, 'Done').click();
  await button(page, 'Generate video').click();
  await expect(page.getByRole('dialog', { name: 'fal' })).toBeVisible();
  await page.keyboard.press('Escape');
  await button(page, 'Reset').click();
  await button(page, 'Reset editor').click();
  await expect(page.locator('#prompt')).toHaveValue('');
});

test('remembers controls while clearing tab credentials and drafts on reload', async ({ page }) => {
  await unlock(page);
  await connect(page);
  await button(page, 'Selfies').click();
  await page.locator('#prompt').fill('This draft stays in memory');
  await page.getByLabel('Upload reference images').setInputFiles('public/iris.webp');
  await expect(page.getByAltText('Source preview 1')).toBeVisible();
  await button(page, 'Use dark theme').click();
  await expect(page.locator('.workspace')).toHaveAttribute('data-theme', 'dark');
  const storage = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
  expect(storage).not.toContain('browser-fixture');
  expect(storage).not.toContain('This draft');
  expect(storage).not.toContain('blob:');
  await page.reload();
  await expect(button(page, 'Selfies')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#prompt')).toHaveValue('');
  await expect(button(page, 'Add key')).toBeVisible();
  await expect(page.getByAltText('Reference 1')).toHaveCount(0);
  await expect(button(page, 'Use light theme')).toBeVisible();
});

test('creates an image, downloads, favorites, reuses, animates, searches and deletes', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await unlock(page);
  await connect(page);
  const prompt = 'A potted fern by a window';
  await page.locator('#prompt').fill(prompt);
  await page.keyboard.press('Control+Enter');
  const output = page.getByRole('img', { name: prompt });
  await expect(output).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => output.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(256);
  const imageURL = await output.getAttribute('src');
  expect(imageURL).toMatch(/^\/api\/jobs\/.+\/file$/);
  await button(page, 'Add favorite').click();
  await expect(button(page, 'Remove favorite')).toBeVisible();
  await button(page, 'Generation details').click();
  await expect(page.getByRole('dialog')).toContainText(prompt);
  await page.keyboard.press('Escape');
  await button(page, 'Full screen').click();
  await button(page, 'Zoom in').click();
  await expect(page.getByText('150%')).toBeVisible();
  await page.keyboard.press('Escape');
  const downloading = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download' }).click();
  expect((await downloading).suggestedFilename()).toMatch(/^phottly-.*\.png$/);
  await button(page, 'Library').click();
  await button(page, 'Favorites').click();
  await page.getByLabel('Search library').fill('fern');
  await page.getByRole('button', { name: 'View ' + prompt }).click();
  await button(page, 'Reuse settings').click();
  await expect(page.locator('#prompt')).toHaveValue(prompt);
  await button(page, 'Animate').click();
  await expect(button(page, 'Video')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByAltText('Reference 1')).toBeVisible();
  await page.locator('#prompt').fill('Leaves sway slowly');
  await button(page, 'Generate video').click();
  const video = page.getByLabel('Generated video');
  await expect(video).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => video.evaluate((el) => (el as HTMLVideoElement).videoWidth)).toBe(128);
  const src = await video.getAttribute('src');
  const range = await page.request.get(src!, { headers: { Range: 'bytes=0-31' } });
  expect(range.status()).toBe(206);
  expect((await range.body()).length).toBe(32);
  await button(page, 'Library').click();
  await button(page, 'Videos').click();
  await expect(page.locator('.library-view')).toHaveCount(1);
  await button(page, 'Delete').click();
  await button(page, 'Delete item').click();
  await expect(page.getByText('No matches')).toBeVisible();
  await button(page, 'Images').click();
  await button(page, 'Delete').click();
  await button(page, 'Delete item').click();
  await expect(page.getByText('Your library is empty')).toBeVisible();
  expect((await page.request.get(imageURL!)).status()).toBe(404);
  expect(errors).toEqual([]);
});

test('keeps reference previews and library controls usable on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await unlock(page);
  await button(page, 'Edit').click();
  await page.getByLabel('Upload reference images').setInputFiles('public/iris.webp');
  await button(page, 'View canvas').click();
  await expect(page.getByAltText('Source preview 1')).toBeVisible();
  await button(page, 'Back to controls').click();
  await button(page, 'Remove image 1').click();
  await button(page, 'Library').click();
  await page.setViewportSize({ width: 320, height: 667 });
  await expect(button(page, 'Favorites')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await button(page, 'Studio options').click();
  await button(page, 'Lock studio').click();
  await expect(page.getByLabel('Studio password')).toBeVisible();
});
