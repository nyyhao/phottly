import { randomUUID } from 'node:crypto';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { memberFor, redeem, revoke, sendCode } from '@phottly/saas/accounts';
import { accountActivity, administer, report } from '@phottly/saas/admin';
import { history } from '@phottly/saas/credits';
import { rateLimit } from '@phottly/saas/database';
import { unitCost } from '@phottly/saas/shared';
import { availableModels, fitSettings } from '@/lib/studio';
import { generate } from '@/server/generation';
import { collect } from '@/server/collector';
import { Library, pollInterval } from '@/server/store';
import { business, challengeFor, signIn, customer, options, products } from './saas-helpers';
import { picture } from './helpers';

let app: Awaited<ReturnType<typeof business>>;
beforeEach(async () => {
  app = await business();
});
afterEach(() => {
  app.close();
  vi.useRealTimers();
});

describe('SaaS accounts', () => {
  it('only admits the email that received a one-use code and never stores the code or session token', async () => {
    const { db, config } = app;
    const { challenge, code } = await challengeFor(db, config, 'Person@Example.org');
    expect(code).toMatch(/^\d{8}$/);
    expect(db.prepare('SELECT digest FROM challenges WHERE id=?').get(challenge)?.digest).not.toBe(code);
    const token = redeem(db, config, challenge, code);
    expect(memberFor(db, config, token)).toMatchObject({
      email: 'person@example.org',
      admin: false,
      balance: 20,
    });
    expect(db.prepare('SELECT 1 FROM logins WHERE digest=?').get(token)).toBeUndefined();
    expect(() => redeem(db, config, challenge, code)).toThrow(/expired/);
    expect(memberFor(db, { ...config, secret: randomUUID() }, token)).toBeUndefined();
    revoke(db, config, token);
    expect(memberFor(db, config, token)).toBeUndefined();
  });

  it('rate limits sends, caps attempts, expires codes and grants welcome credits once', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { db, config } = app;
    await expect(sendCode(db, config, customer)).rejects.toMatchObject({ status: 429 });
    const login = await challengeFor(db, config, 'test@example.org');
    const wrong = login.code === '00000000' ? '11111111' : '00000000';
    for (let i = 0; i < 5; i++) expect(() => redeem(db, config, login.challenge, wrong)).toThrow(/incorrect/);
    expect(() => redeem(db, config, login.challenge, login.code)).toThrow(/incorrect/);
    const old = await challengeFor(db, config, 'new@example.org');
    vi.advanceTimersByTime(600001);
    expect(() => redeem(db, config, old.challenge, old.code)).toThrow(/expired/);
    const again = await signIn(db, config, customer);
    expect(again.user.balance).toBe(20);
    expect(history(db, again.user.id).entries).toHaveLength(1);
    vi.advanceTimersByTime(8 * 86400000);
    expect(memberFor(db, config, again.token)).toBeUndefined();
  });

  it('keeps new signups closed even if a pending code predates the change', async () => {
    const { db, config } = app;
    const login = await challengeFor(db, config, 'test@example.org');
    config.signup = 'closed';
    expect(() => redeem(db, config, login.challenge, login.code)).toThrow(/incorrect/);
    const send = vi.fn<typeof fetch>();
    await sendCode(db, config, 'denied@example.org', send);
    expect(send).not.toHaveBeenCalled();
  });

  it('limits generation uploads and billing actions separately for each user', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { a, b, member, db } = app;
    const bill = () => rateLimit(db, member.user.id, 'billing');
    for (let i = 0; i < 20; i++) b.startUpload();
    expect(() => b.startUpload()).toThrow(/Too many/);
    expect(() => a.startUpload()).not.toThrow();
    for (let i = 0; i < 10; i++) bill();
    expect(bill).toThrow(/Too many/);
    vi.advanceTimersByTime(60000);
    expect(bill).not.toThrow();
    expect(() => b.startUpload()).not.toThrow();
  });

  it('defaults to closed registration and permits a verified admin to bootstrap', async () => {
    const closed = options({ PHOTTLY_REGISTRATION: '', PHOTTLY_ADMIN_EMAILS: 'team@example.org' });
    expect(closed.signup).toBe('closed');
    const { user } = await signIn(app.db, closed, 'team@example.org');
    expect(user.admin).toBe(true);
    expect(options({ STRIPE_SECRET_KEY: ['rk', 'test', 'live', 'fixture'].join('_') }).billing?.live).toBe(
      false,
    );
    expect(() =>
      options({
        PHOTTLY_ORIGIN: 'http://localhost:3000',
        STRIPE_SECRET_KEY: ['sk', 'live', 'fixture'].join('_'),
      }),
    ).toThrow(/setup/);
  });

  it.each<Record<string, string>>([
    { PHOTTLY_SAAS_SECRET: '' },
    { PHOTTLY_ADMIN_EMAILS: '' },
    { PHOTTLY_ORIGIN: 'http://studio.example.org' },
    { STRIPE_WEBHOOK_SECRET: '' },
    { PHOTTLY_RATES: '{"image":-10}' },
    { PHOTTLY_OFFERS: JSON.stringify([products[0], products[0]]) },
  ])('fails closed on invalid configuration %j', (bad) => {
    expect(() => options(bad)).toThrow(/setup/);
  });
});

describe('Admin controls', () => {
  it('requires a new sign-in for promotions and removes admin rights on the next request', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { db, member, config } = app;
    const promoted = { ...config, admins: [...config.admins, member.user.email] };
    expect(memberFor(db, promoted, member.token)?.admin).toBe(false);
    vi.advanceTimersByTime(60001);
    const fresh = await signIn(db, promoted, member.user.email);
    expect(fresh.user.admin).toBe(true);
    expect(memberFor(db, config, fresh.token)?.admin).toBe(false);
  });
  it('protects the dashboard, records adjustments once and prevents overdrafts', () => {
    const { db, config, admin, member } = app;
    const adjustment = {
      action: 'adjust',
      delta: 7,
      id: randomUUID(),
      user: member.user.id,
      reason: 'Support request',
    };
    expect(() => report(db, config, member.user, '', 0)).toThrow(/Admin/);
    expect(() => accountActivity(db, config, member.user, admin.user.id)).toThrow(/Admin/);
    expect(() => administer(db, config, { ...member.user, admin: true }, adjustment)).toThrow(/Admin/);
    administer(db, config, admin.user, adjustment);
    administer(db, config, admin.user, adjustment);
    expect(() => administer(db, config, admin.user, { ...adjustment, delta: 8 })).toThrow(/already/);
    expect(() => administer(db, config, admin.user, { ...adjustment, id: randomUUID(), delta: -28 })).toThrow(
      /exceeds/,
    );
    expect(memberFor(db, config, member.token)?.balance).toBe(27);
    const dashboard = report(db, config, admin.user, 'MEMBER', 0);
    expect(dashboard.users).toHaveLength(1);
    expect(dashboard.matches).toBe(1);
    expect(dashboard.audit).toHaveLength(1);
    expect(accountActivity(db, config, admin.user, member.user.id)).toEqual(history(db, member.user.id));
    expect(JSON.stringify(history(db, member.user.id))).not.toContain('Support request');
    expect(report(db, config, admin.user, "' OR 1=1", 0).matches).toBe(0);
  });

  it('revokes sessions when suspending or restoring accounts and protects administrators', () => {
    const { db, config, admin, member, b } = app;
    const op = { action: 'suspend', user: member.user.id, reason: 'Owner request', id: randomUUID() };
    expect(() => administer(db, config, admin.user, { ...op, user: admin.user.id })).toThrow(/administrator/);
    administer(db, config, admin.user, op);
    expect(memberFor(db, config, member.token)).toBeUndefined();
    expect(() => b.reserve(randomUUID(), fitSettings({ prompt: 'hi' }), 0, 'server')).toThrow(/paused/);
    administer(db, config, admin.user, { ...op, id: randomUUID(), action: 'restore' });
    expect(memberFor(db, config, member.token)).toBeUndefined();
    expect(report(db, config, admin.user, '', 0).totals.suspended).toBe(0);
  });
});

describe('Private libraries and atomic credit reservations', () => {
  const settings = fitSettings({ prompt: 'A green boat on a lake' });
  it('isolates identical batch IDs, polls, files and edits by account', () => {
    const { a, b, store, db, member } = app;
    const id = randomUUID();
    const [privateJob] = a.reserve(id, settings, 0, 'server').jobs;
    const [other] = b.reserve(id, settings, 0, 'server').jobs;
    expect(other!.id).not.toBe(privateJob!.id);
    expect(store.list().jobs).toEqual([]);
    expect(b.list().jobs).toEqual([other]);
    a.submitted(privateJob!.id, { id: 'task' });
    expect(b.claim(privateJob!.id, Date.now() + 5000)).toBeNull();
    expect(b.ready(privateJob!.id, 'image/jpeg')).toBe(false);
    b.fail(privateJob!.id, 'failed');
    expect(() => b.favorite(privateJob!.id, true)).toThrow(/library/);
    expect(() => b.forget(privateJob!.id)).toThrow(/library/);
    expect(() => b.forget(other!.id)).toThrow(/Wait/);
    expect(a.get(privateJob!.id).state).toBe('running');
    expect(history(db, member.user.id).entries[0]?.balance).toBe(19);
  });
  it('rejects unpaid work before any provider call, including reference preparation', async () => {
    const { b } = app;
    const transport = vi.fn<typeof fetch>();
    const video = fitSettings({ mode: 'video', prompt: 'A green boat at dusk', seconds: 8 });
    const store = b.forMember({
      account: app.member.user.id,
      rates: { image: 1, videoSecond: 50, models: {} },
    });
    await expect(
      generate(
        { store, client: { key: 'fixture', fetch: transport } },
        { batch: randomUUID(), settings: video, files: [] },
        'server',
      ),
    ).rejects.toMatchObject({ status: 402 });
    expect(transport).not.toHaveBeenCalled();
    expect(b.list().jobs).toHaveLength(0);
  });
  it('prices a batch on the server and refunds only unsuccessful outputs once', () => {
    const { db, config, member, b } = app;
    const id = randomUUID();
    const many = { ...settings, count: 3 };
    const jobs = b.reserve(id, many, 0, 'server').jobs;
    expect(b.reserve(id, many, 0, 'server').created).toBe(false);
    expect(memberFor(db, config, member.token)?.balance).toBe(17);
    b.fail(jobs[0]!.id, 'Failed');
    b.fail(jobs[0]!.id, 'Again');
    b.ready(jobs[1]!.id, 'image/jpeg');
    b.fail(jobs[1]!.id, 'Late error');
    b.fail(jobs[2]!.id, 'Failed');
    const reportAfterFailure = report(db, config, app.admin.user, 'member', 0);
    expect(reportAfterFailure.totals.spent).toBe(1);
    expect(reportAfterFailure.users[0]?.outputs).toBe(1);
    expect(memberFor(db, config, member.token)?.balance).toBe(19);
    for (const job of jobs) b.forget(job.id);
    expect(() => b.reserve(id, many, 0, 'server')).toThrow(/already/);
    expect(memberFor(db, config, member.token)?.balance).toBe(19);
  });
  it('uses the most specific rate and rejects disabled selections', () => {
    const rates = {
      image: 2,
      videoSecond: 4,
      models: {
        [settings.model]: 6,
        [settings.provider + '/' + settings.model + ':' + settings.resolution]: 0,
      },
    };
    expect(unitCost(rates, { ...settings, seconds: 5, model: 'other' })).toBe(20);
    expect(unitCost(rates, { ...settings, resolution: '4K' })).toBe(6);
    expect(unitCost(rates, settings)).toBe(0);
    const store = app.store.forMember({ account: app.member.user.id, rates });
    expect(() => store.reserve(randomUUID(), settings, 0, 'server')).toThrow(/unavailable/);
  });
  it('offers only connected models and paid resolutions with the same rates used on the server', () => {
    const rates = {
      image: 0,
      videoSecond: 0,
      models: {
        'nano-banana-3:1K': 4,
        'google/nano-banana-3': 0,
        'google/nano-banana-3:2K': 8,
      },
    };
    const available = availableModels('google', 'image', rates);
    expect(available).toHaveLength(1);
    expect(available[0]?.resolutions).toEqual(['2K']);
    expect(availableModels('google', 'video', rates)).toHaveLength(0);
    const selection = fitSettings({ provider: 'wavespeed', resolution: '1K' }, ['openai', 'google'], rates);
    expect(selection).toMatchObject({ provider: 'google', model: 'nano-banana-3', resolution: '2K' });
    expect(unitCost(rates, selection)).toBe(8);
    expect(unitCost(rates, { ...selection, resolution: '1K' })).toBe(0);
    expect(unitCost(rates, { ...selection, provider: 'fal', resolution: '1K' })).toBe(4);
  });
  it('prevents a competing connection from spending the same credits', () => {
    const { member, store } = app;
    const another = new Library(store.root);
    const scope = { account: member.user.id, rates: { image: 15, videoSecond: 8, models: {} } };
    try {
      store.forMember(scope).reserve(randomUUID(), settings, 0, 'server');
      expect(() => another.forMember(scope).reserve(randomUUID(), settings, 0, 'server')).toThrow(/credits/);
      expect(app.b.list().jobs).toHaveLength(1);
    } finally {
      another.db.close();
    }
  });
  it('continues tracking when the browser is closed and refunds abandoned jobs', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { b, db, member, config, store } = app;
    const one = b.reserve(randomUUID(), settings, 0, 'server').jobs[0]!;
    const two = b.reserve(randomUUID(), settings, 0, 'server').jobs[0]!;
    b.submitted(one.id, { id: 'task' });
    vi.advanceTimersByTime(pollInterval + 1000);
    const transport = vi.fn<typeof fetch>(async () =>
      Response.json({ data: { status: 'completed', outputs: ['https://media.example.org/image'] } }),
    );
    await collect(
      store,
      config.rates,
      () => 'fixture',
      transport,
      async () => picture(),
    );
    expect(transport).toHaveBeenCalledOnce();
    expect(b.get(one.id).state).toBe('ready');
    vi.advanceTimersByTime(16 * 60_000);
    await collect(store, config.rates, () => 'fixture', transport);
    expect(b.get(two.id).state).toBe('failed');
    expect(memberFor(db, config, member.token)?.balance).toBe(19);
  });
});
