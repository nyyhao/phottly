import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';
import { MEDIA_RETENTION_DAYS } from '../../src/config/media-retention';
import { getCreationCreditCost } from '../../src/components/create/models';

async function expectPlayableClip(page: Page) {
  const video = page.locator('video').first();
  await expect(video).toBeVisible({ timeout: 30000 });
  await expect
    .poll(() =>
      video.evaluate((clip: HTMLVideoElement) => clip.videoWidth > 0 && clip.duration > 0 && !clip.error),
    )
    .toBe(true);
}
async function createAccount(page: Page) {
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (
      ['http://127.0.0.1:3100', 'http://127.0.0.1:45672'].includes(url.origin) ||
      ['blob:', 'data:'].includes(url.protocol)
    )
      return route.continue();
    return route.abort();
  });
  await page.goto('/sign-up');
  const password = randomUUID();
  await page.locator('input[name=email]').fill(`studio-${randomUUID()}@example.org`);
  await page.locator('input[name=password]').fill(password);
  await page.locator('input[name=confirmPassword]').fill(password);
  await page.getByRole('button', { name: /create account/i }).click();
  await expect(page).toHaveURL(/\/app\/ai-studio/);
  await page.getByRole('button', { name: /skip tour/i }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('a new studio account can consent, create, and find its work in the library', async ({ page }) => {
  test.setTimeout(240_000);
  await test.step('Register and check admin isolation', async () => {
    await createAccount(page);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/app\/ai-studio/);
  });
  const generate = page.getByRole('button', { name: /^generate/i }).first();
  await test.step('Decline processing before creating an image', async () => {
    await page.goto('/app/create');
    await page.locator('textarea').first().fill('A blue ceramic teapot in soft light');
    let submissions = 0;
    page.on('request', (req) => {
      if (req.method() === 'POST' && new URL(req.url()).pathname.endsWith('/runs')) submissions++;
    });
    await generate.click();
    await page.getByRole('button', { name: /not now/i }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    expect(submissions).toBe(0);
    await generate.click();
    const agree = page.getByRole('button', { name: /allow ai processing/i });
    await expect(agree).toBeDisabled();
    const choices = page.getByRole('alertdialog').getByRole('checkbox');
    await expect(choices).toHaveCount(2);
    await choices.nth(0).click();
    await choices.nth(1).click();
    await agree.click();
    await expect.poll(() => submissions).toBe(1);
    await expect(page.locator('img[src*="/assets/"]').first()).toBeVisible({ timeout: 30000 });
    expect(submissions).toBe(1);
    await page.getByRole('button', { name: 'Details', exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText(/preview/i);
    await page.getByRole('button', { name: /got it/i }).click();
  });
  await test.step('Render a playable clip and open the assets library', async () => {
    await page
      .getByRole('link', { name: /^video$/i })
      .first()
      .click();
    await page.getByPlaceholder('Describe the video you want').fill('Blue waves roll past the camera');
    await generate.click();
    await expectPlayableClip(page);
    await page.goto('/app/assets');
    await expect(
      page.getByText(`Files expire after ${MEDIA_RETENTION_DAYS} days.`, { exact: false }),
    ).toBeVisible();
    await expect(page.getByText(/studio administrators can view/i)).toBeVisible();
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
    await expect(page.getByRole('img', { name: /photo from/i }).first()).toBeVisible();
  });
  await test.step('Use the mobile picker with a synthetic reference', async () => {
    await page.goto('/app/ai-studio');
    await page.getByRole('button', { name: /upload a face/i }).click();
    await page.getByPlaceholder(/avatar name/i).fill('Orbit');
    const buffer = await sharp({ create: { width: 960, height: 960, channels: 3, background: '#742576' } })
      .png()
      .toBuffer();
    await page
      .locator('input[type=file]')
      .last()
      .setInputFiles({ name: 'orbit.png', mimeType: 'image/png', buffer });
    await page.getByRole('button', { name: /add to cast/i }).click();
    const picker = page.getByText('Photoshoot', { exact: true }).first();
    await expect(picker).toBeVisible();
    await page.reload();
    await page.setViewportSize({ width: 390, height: 844 });
    await picker.click();
    const nav = page.getByRole('navigation', { name: 'Generation mode' });
    for (const name of ['Free mode', 'Photoshoot', 'Selfies', 'Remix', 'Edit', 'Video']) {
      await expect(nav.getByText(name, { exact: true })).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await nav.getByText('Free mode', { exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Prompt', exact: true })).toBeVisible();
  });
  await test.step('Create with the same subject across all six modes', async () => {
    await page.setViewportSize({ width: 1440, height: 940 });
    const picker = page.getByRole('button', { name: /^Mode: / }).first();
    const nav = page.getByRole('navigation', { name: 'Generation mode' });
    const modes = [
      ['Free mode', 'custom_scene'],
      ['Photoshoot', 'posts'],
      ['Selfies', 'selfies'],
      ['Remix', 'ultrareal_remix'],
      ['Edit', 'edit'],
      ['Video', 'video'],
    ] as const;
    for (const [label, mode] of modes) {
      await test.step(label, async () => {
        if (mode === 'edit' || mode === 'video') {
          const action = mode === 'edit' ? 'Edit' : 'Make video';
          await page.getByRole('button', { name: action, exact: true }).first().click();
        } else if (mode !== 'custom_scene') {
          await picker.click();
          await nav.getByText(label, { exact: true }).click();
        }
        await expect(picker).toHaveAccessibleName(`Mode: ${label}`);
        if (mode === 'custom_scene' || mode === 'edit' || mode === 'video') {
          await page
            .locator('textarea')
            .last()
            .fill(mode === 'video' ? 'Move slowly toward the horizon' : 'Soft golden light over blue mountains');
        }
        await expect(generate).toBeEnabled();
        const match = /([\d,]+) cr/i.exec(await generate.innerText());
        expect(match).toBeTruthy();
        const quoted = Number(match![1].replaceAll(',', ''));
        expect(quoted).toBeGreaterThan(0);
        const request = page.waitForResponse(
          (response) =>
            response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/v1/runs',
        );
        await generate.click();
        if (mode === 'custom_scene') await page.getByRole('button', { name: /got it/i }).click();
        const response = await request;
        expect(response.status()).toBe(201);
        const run = await response.json();
        expect(run.chargedCredits).toBe(quoted);
        await expect
          .poll(
            async () => {
              const result = await page.request.get(`/api/v1/runs/${run.runId}`);
              const details = await result.json();
              return {
                mode: details.mode,
                status: details.status,
                credits: details.chargedCredits,
                refunded: details.refundedCredits,
                delivered: details.deliveredCount > 0 && details.deliveredCount === details.requestedOutputs,
              };
            },
            { timeout: 30000 },
          )
          .toEqual({ mode, status: 'completed', credits: quoted, refunded: 0, delivered: true });
      });
    }
  });
  await test.step('Play the saved video after reopening the subject', async () => {
    const failures: number[] = [];
    page.on('response', (response) => {
      if (new URL(response.url()).pathname.startsWith('/api/v1/assets/') && response.status() >= 400) {
        failures.push(response.status());
      }
    });
    await page.reload();
    await expectPlayableClip(page);
    expect(failures).toEqual([]);
  });
  await test.step('Connect a prompt to an image and run the saved workflow', async () => {
    await page.setViewportSize({ width: 1440, height: 940 });
    await page.goto('/app/workflow');
    await page.getByRole('button', { name: /new workflow/i }).click();
    await expect(page).toHaveURL(/\/workflow\/[^/]+$/);
    await page.getByText('Prompt', { exact: true }).last().click();
    await page.getByText('Generate image', { exact: true }).first().click();
    await page.getByPlaceholder('Write the prompt').fill('Cherry blossoms in the mountains');
    await page.getByRole('combobox', { name: 'Model' }).click();
    await page.getByRole('option', { name: /Nano Banana 3/i }).click();
    const source = page.locator('[data-handleid="prompt"].source').first();
    const target = page.locator('[data-handleid="prompt"].target').first();
    await expect(target).toBeVisible();
    await source.dragTo(target, { steps: 20 });
    await expect(page.locator('.react-flow__edge')).toHaveCount(1);
    await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible();
    const request = page.waitForResponse(
      (response) => response.request().method() === 'POST' && /\/workflows\/[^/]+\/runs$/.test(response.url()),
    );
    await page.getByRole('button', { name: /^run$/i }).first().click();
    const started = await (await request).json();
    const cost = getCreationCreditCost({ type: 'image', model: 'nano-banana-3' });
    expect(started.quotedCredits).toBe(cost);
    await expect(page.getByText(/^done$/i).first()).toBeVisible({ timeout: 30000 });
    const details = await (await page.request.get(`/api/v1/workflow-runs/${started.workflowRunId}`)).json();
    expect(details.graph.nodes).toContainEqual(
      expect.objectContaining({ kind: 'generation', model: 'nano-banana-3' }),
    );
    const generation = details.nodeRuns.find((node: { generationRunId: string | null }) => node.generationRunId);
    const result = await (await page.request.get(`/api/v1/runs/${generation.generationRunId}`)).json();
    expect(result.chargedCredits).toBe(cost);
  });
});
