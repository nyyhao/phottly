import { readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';
import Stripe from 'stripe';
import { fitSettings } from '../../src/lib/studio';
import { makeInvoice, makePlan } from '../stripe-fixtures';

const baseURL = 'http://127.0.0.1:33198';
test.use({ baseURL });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const headers = (account: string) => ({
  Origin: baseURL,
  'X-Phottly': 'studio',
  'X-Phottly-Account': account,
});
const account = async (page: Page) => (await (await page.request.get('/api/session')).json()).saas.member;

function signedEvent(page: Page, type: string, object: unknown) {
  const payload = JSON.stringify({
    id: 'evt_' + randomUUID(),
    type,
    object: 'event',
    livemode: false,
    created: Math.floor(Date.now() / 1000),
    data: { object },
  });
  const signature = Stripe.webhooks.generateTestHeaderString({
    payload,
    secret: ['whsec', 'playwright', 'fixture'].join('_'),
  });
  return (data = payload) =>
    page.request.post('/api/saas/webhook', {
      data,
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': signature },
    });
}

async function login(page: Page, email: string) {
  await page.goto('/');
  await page.getByLabel('Email address').fill(email);
  await button(page, 'Email me a code').click();
  await page.getByLabel('Sign-in code').waitFor();
  const letter = JSON.parse(readFileSync('.next/test-inbox.json', 'utf8'));
  expect(letter.email).toBe(email);
  await page.getByLabel('Sign-in code').fill(letter.code);
  await button(page, 'Sign in').click();
  await expect(button(page, 'Studio')).toBeVisible();
  return account(page);
}

test('disables SaaS endpoints in the standard studio', async ({ request }) => {
  for (const [path, method] of [
    ['auth', 'POST'],
    ['billing', 'GET'],
    ['admin', 'GET'],
    ['webhook', 'POST'],
  ] as const) {
    const res = await request.fetch('http://127.0.0.1:33197/api/saas/' + path, { method });
    expect(res.status()).toBe(404);
  }
});

test('scopes every job action to the signed-in customer and enforces the quoted cost', async ({
  page,
  browser,
}) => {
  expect((await page.request.get('/api/jobs')).status()).toBe(401);
  expect((await page.request.get('/api/saas/admin')).status()).toBe(401);
  expect(
    (
      await page.request.post('/api/session', {
        headers: headers(''),
        data: { password: 'browser-test-'.repeat(2) },
      })
    ).status(),
  ).toBe(403);
  const a = await login(page, 'artist@example.org');
  expect(a).toMatchObject({ admin: false, balance: 25 });
  await expect(button(page, 'Connections')).toHaveCount(0);
  await expect(button(page, 'Admin')).toHaveCount(0);
  expect((await page.request.get('/api/saas/admin')).status()).toBe(403);
  const inputs = {
    batch: randomUUID(),
    settings: JSON.stringify(fitSettings({ provider: 'google', prompt: 'Blue vase' })),
    credits: '1',
  };
  expect((await page.request.post('/api/jobs', { headers: headers(a.id), multipart: inputs })).status()).toBe(
    409,
  );
  expect(
    (
      await page.request.post('/api/jobs', { headers: headers(a.id), multipart: { ...inputs, credits: '2' } })
    ).status(),
  ).toBe(202);
  await page.reload();
  await expect(page.locator('.credit-balance')).toContainText('23');
  const owned = (await (await page.request.get('/api/jobs')).json()).jobs;
  expect(owned).toHaveLength(1);
  const id = owned[0].id;
  const path = '/api/jobs/' + id;
  await expect.poll(async () => (await page.request.get(path + '/file')).status()).toBe(200);
  const other = await browser.newPage({ baseURL });
  try {
    const b = await login(other, 'other@example.org');
    expect((await (await other.request.get('/api/jobs')).json()).jobs).toEqual([]);
    for (const variant of ['', '?preview', '?reference', '?download']) {
      expect((await other.request.get(path + '/file' + variant)).status()).toBe(404);
    }
    expect((await other.request.head(path + '/file')).status()).toBe(404);
    expect((await other.request.post(path, { headers: headers(b.id) })).status()).toBe(404);
    expect(
      (await other.request.patch(path, { headers: headers(b.id), data: { favorite: true } })).status(),
    ).toBe(404);
    expect((await other.request.delete(path, { headers: headers(b.id) })).status()).toBe(404);
    expect(
      (await other.request.post('/api/jobs', { headers: headers(a.id), multipart: inputs })).status(),
    ).toBe(401);
    expect(
      (
        await other.request.post('/api/jobs', {
          headers: { ...headers(b.id), 'X-Provider-Key': 'injected' },
          multipart: { ...inputs, credits: '2' },
        })
      ).status(),
    ).toBe(403);
    expect((await page.request.get(path + '/file')).status()).toBe(200);
    expect((await account(other)).balance).toBe(25);
    await other.locator('#prompt').fill('Still life');
    await expect(other.locator('.cost')).toHaveText('2 credits total');
    await button(other, 'Generate image').click();
    await expect(other.getByRole('link', { name: 'Download' })).toBeVisible({ timeout: 15000 });
    await expect(other.locator('.credit-balance')).toContainText('23');
    await other.locator('.credit-balance').click();
    await button(other, 'Activity').click();
    await expect(other.getByText('23 left')).toBeVisible();
  } finally {
    await other.close();
  }
});

test('uses signed Checkout fulfillment and preserves the editor draft', async ({ page, context }) => {
  const buyer = await login(page, 'buyer@example.org');
  const before = buyer.balance;
  await context.route('https://checkout.stripe.com/**', (r) => r.fulfill({ body: 'Checkout fixture' }));
  await context.route('https://billing.stripe.com/**', (r) => r.fulfill({ body: 'Portal fixture' }));
  const order = '/api/saas/billing';
  const spoof = await page.request.post(order, {
    headers: headers(buyer.id),
    data: { action: 'checkout', offer: 'mini', amount: 1 },
  });
  expect(spoof.status()).toBe(400);
  const quote = (await (await page.request.get(order)).json()).offers[0];
  const changed = await page.request.post(order, {
    headers: headers(buyer.id),
    data: { action: 'checkout', offer: { ...quote, credits: quote.credits + 1 } },
  });
  expect(changed.status()).toBe(409);
  const foreign = await page.request.post(order, {
    headers: { ...headers(buyer.id), Origin: 'https://example.org' },
    data: { action: 'checkout', offer: 'mini' },
  });
  expect(foreign.status()).toBe(403);
  await page.goto('/?billing=success');
  await expect(page.getByRole('dialog')).toBeVisible();
  expect((await account(page)).balance).toBe(before);
  await page.keyboard.press('Escape');
  await page.locator('#prompt').fill('A private idea');
  await page.locator('.credit-balance').click();
  const checkoutPage = context.waitForEvent('page');
  await button(page, 'Buy Top up').click();
  const checkout = await checkoutPage;
  await expect(checkout).toHaveURL('https://checkout.stripe.com/fixture');
  await checkout.close();
  expect((await account(page)).balance).toBe(before);
  const session = JSON.parse(readFileSync('.next/test-checkout.json', 'utf8'));
  const webhook = signedEvent(page, 'checkout.session.completed', session);
  expect((await webhook('{}')).status()).toBe(400);
  expect((await webhook()).status()).toBe(200);
  expect((await webhook()).status()).toBe(200);
  await button(page, 'Refresh balance').click();
  await expect(page.locator('.balance-banner')).toContainText('125');
  expect((await account(page)).balance).toBe(before + 100);
  const portalPage = context.waitForEvent('page');
  await button(page, 'Manage billing').click();
  const portal = await portalPage;
  await expect(portal).toHaveURL('https://billing.stripe.com/fixture');
  await portal.close();
  await page.keyboard.press('Escape');
  await expect(page.locator('#prompt')).toHaveValue('A private idea');
});

test('tracks a monthly purchase, renewal, partial refund and cancellation in the customer wallet', async ({
  page,
  context,
}) => {
  await login(page, 'monthly@example.org');
  await context.route('https://checkout.stripe.com/**', (r) => r.fulfill({ body: 'Checkout fixture' }));
  await page.locator('.credit-balance').click();
  const checkoutPage = context.waitForEvent('page');
  await button(page, 'Subscribe to Studio Plus').click();
  const checkout = await checkoutPage;
  await expect(checkout).toHaveURL('https://checkout.stripe.com/plan');
  await checkout.close();
  const { id, customer } = JSON.parse(readFileSync('.next/test-plan-order.json', 'utf8'));
  const plan = makePlan(id, customer);
  const invoice = makeInvoice(id, customer, 2400);
  const send = async (type: string, object: unknown) => {
    writeFileSync('.next/test-plan.json', JSON.stringify({ plan, invoice }), { mode: 0o600 });
    expect((await signedEvent(page, type, object)()).status()).toBe(200);
  };
  await send('customer.subscription.created', plan);
  expect((await account(page)).balance).toBe(25);
  await send('invoice.paid', invoice);
  await send('invoice.paid', invoice);
  await button(page, 'Refresh balance').click();
  await expect(page.locator('.balance-banner')).toContainText('525');
  await expect(page.locator('.plan-status')).toContainText('Studio Plus');
  await expect(button(page, 'Manage Studio Plus')).toBeVisible();
  invoice.id = 'in_next';
  invoice.billing_reason = 'subscription_cycle';
  invoice.payments.data[0]!.payment.payment_intent = 'pi_next';
  await send('invoice.paid', invoice);
  expect((await account(page)).balance).toBe(1025);
  await send('refund.created', {
    id: 're_part',
    payment_intent: 'pi_next',
    amount: 1200,
    status: 'succeeded',
  });
  plan.cancel_at_period_end = true;
  await send('customer.subscription.updated', plan);
  await button(page, 'Refresh balance').click();
  await expect(page.locator('.plan-status')).toContainText('Ends');
  await expect(page.locator('.balance-banner')).toContainText('775');
  await send('customer.subscription.deleted', { ...plan, status: 'canceled' });
  await button(page, 'Refresh balance').click();
  await expect(button(page, 'Subscribe to Studio Plus')).toBeVisible();
  await button(page, 'Activity').click();
  await expect(page.getByText('Refund or dispute')).toBeVisible();
  await expect(page.getByText('775 left')).toBeVisible();
});

test('manages credits and access from the Mosh dashboard on desktop and phone', async ({ page, browser }) => {
  const owner = await login(page, 'owner@example.org');
  expect(owner.admin).toBe(true);
  const user = await browser.newPage({ baseURL });
  try {
    const member = await login(user, 'customer@example.org');
    await button(page, 'Use Mosh theme').click();
    await button(page, 'Admin').click();
    const manage = page.getByRole('button', { name: /Manage customer@example.org/ });
    await page.getByLabel('Search accounts').fill('customer@example.org');
    await manage.click();
    await page.getByRole('spinbutton', { name: 'Credits' }).fill('10');
    await page.getByLabel('Reason for the admin log').fill('Customer service');
    await button(page, 'Add credits').click();
    await expect(manage).toContainText('35');
    expect((await account(user)).balance).toBe(35);
    await button(page, 'Admin log').click();
    await expect(page.getByText('Customer service')).toBeVisible();
    await page.setViewportSize({ width: 320, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await button(page, 'Accounts').click();
    await manage.click();
    await button(page, 'Activity').click();
    await expect(page.getByText('Admin adjustment')).toBeVisible();
    await expect(page.getByText('35 left')).toBeVisible();
    await expect(page.getByText('Customer service')).toHaveCount(0);
    expect((await user.request.get('/api/saas/admin?user=' + owner.id)).status()).toBe(403);
    await button(page, 'Access').click();
    await page.getByLabel('Reason for the admin log').fill('Requested access pause');
    await button(page, 'Suspend access').click();
    await expect(manage).toContainText('Suspended');
    expect((await user.request.get('/api/jobs')).status()).toBe(401);
    expect((await user.request.get('/api/saas/billing', { headers: headers(member.id) })).status()).toBe(401);
    await manage.click();
    await button(page, 'Access').click();
    await page.getByLabel('Reason for the admin log').fill('Pause ended');
    await button(page, 'Restore access').click();
    await expect(manage).toContainText('Active');
    await button(page, 'Studio').click();
    await button(page, 'Studio options').click();
    await button(page, 'Admin dashboard').click();
    await expect(page.getByRole('heading', { name: /Admin dashboard/i })).toBeVisible();
  } finally {
    await user.close();
  }
});
