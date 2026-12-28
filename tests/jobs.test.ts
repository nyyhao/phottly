import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { fitSettings } from '@/lib/studio';
import { generate, refresh } from '@/server/generation';
import { review } from '@/server/policy';
import { pollInterval } from '@/server/store';
import { byteRange, removeFiles, sanitizeReference, saveOutput, serveFile } from '@/server/media';
import type { Transport } from '@/server/providers/http';
import { photo, picture, temporaryLibrary } from './helpers';

const key = 'local-job-fixture';
const settings = fitSettings({ prompt: 'A green boat on a lake' });
const url = 'https://media.example.org/image';
let temp: ReturnType<typeof temporaryLibrary>;
const batch = () => ({ batch: crypto.randomUUID(), settings, files: [] as File[] });
const create = () => temp.store.reserve(crypto.randomUUID(), settings, 0, 'server').jobs[0]!;

beforeEach(() => {
  vi.stubEnv('PHOTTLY_MODERATION_URL', undefined);
  vi.stubEnv('PHOTTLY_MODERATION_KEY', undefined);
  temp = temporaryLibrary();
});
afterEach(() => {
  temp.close();
  vi.useRealTimers();
});

describe('generation lifecycle', () => {
  it('reserves one batch even on parallel submissions, tracks it and never persists a credential or signed URL', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { store } = temp;
    const fetch = vi
      .fn<Transport>()
      .mockResolvedValueOnce(Response.json({ code: 200, data: { id: 'local-job' } }))
      .mockResolvedValueOnce(Response.json({ code: 200, data: { status: 'processing' } }))
      .mockResolvedValueOnce(Response.json({ code: 200, data: { status: 'completed', outputs: [url] } }));
    const download = vi.fn(async () => picture());
    const runtime = { store, client: { key, fetch }, download };
    const input = batch();
    const [submitted, repeated] = await Promise.all([
      generate(runtime, input, 'tab'),
      generate(runtime, input, 'tab'),
    ]);
    expect(fetch).toHaveBeenCalledOnce();
    expect(repeated[0]?.id).toBe(submitted[0]!.id);
    const job = store.get(submitted[0]!.id);
    expect(job.state).toBe('running');
    expect(job).not.toHaveProperty('remote');
    expect(job.keySource).toBe('tab');
    await refresh(runtime, job);
    expect(fetch).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(pollInterval + 1);
    await Promise.all([refresh(runtime, job), refresh(runtime, job)]);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(store.get(job.id).state).toBe('running');
    vi.advanceTimersByTime(pollInterval + 1);
    const done = await refresh(runtime, job);
    expect(done).toMatchObject({ state: 'ready', mime: 'image/png' });
    expect(download).toHaveBeenCalledWith(url, 36 * 1024 * 1024);
    expect(await generate(runtime, input, 'tab')).toEqual([done]);
    expect(fetch).toHaveBeenCalledTimes(3);
    for (const name of readdirSync(store.root)) {
      const buffer = readFileSync(store.root + '/' + name);
      expect(buffer.includes(key)).toBe(false);
      expect(buffer.includes(url)).toBe(false);
    }
  });

  it('returns immediately and renders a series with one sanitized reference and distinct framing', async () => {
    const { store } = temp;
    const data = (await picture()).toString('base64');
    const fetch = vi.fn<Transport>(async () => Response.json({ data: [{ b64_json: data }] }));
    const input = {
      ...batch(),
      settings: fitSettings({ provider: 'openai', mode: 'photoshoot', count: 3 }),
      files: [await photo()],
    };
    const waiting: Array<() => Promise<void>> = [];
    const schedule = (work: () => Promise<void>) => waiting.push(work);
    const jobs = await generate({ store, client: { key, fetch }, schedule }, input, 'server');
    expect(fetch).not.toHaveBeenCalled();
    expect(jobs.map((j) => j.state)).toEqual(['submitting', 'submitting', 'submitting']);
    await waiting[0]!();
    expect(store.batch(input.batch).every((j) => j.state === 'ready' && j.referenceCount === 1)).toBe(true);
    const prompts = fetch.mock.calls.map(([, init]) => {
      const form = init.body as FormData;
      expect((form.get('image[]') as File).type).toBe('image/jpeg');
      return form.get('prompt');
    });
    expect(new Set(prompts).size).toBe(3);
  });

  it('stores safe failures without retries or raw upstream messages', async () => {
    const { store } = temp;
    const fetch = vi.fn<Transport>(async () => new Response('private response', { status: 401 }));
    const input = batch();
    const runtime = { store, client: { key, fetch } };
    const failed = await generate(runtime, input, 'server');
    expect(failed[0]).toMatchObject({ state: 'failed', error: expect.stringMatching(/provider/i) });
    expect(failed[0]?.error).not.toContain('private');
    await generate(runtime, input, 'server');
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('releases the polling lease after a transient error and never resubmits', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { store } = temp;
    const job = create();
    store.submitted(job.id, { id: 'local-task' });
    const running = store.get(job.id);
    const fetch = vi
      .fn<Transport>()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ data: { status: 'failed' } }));
    const runtime = { store, client: { key, fetch } };
    vi.advanceTimersByTime(pollInterval + 1);
    await expect(refresh(runtime, running)).rejects.toMatchObject({ status: 503 });
    expect(store.get(job.id).state).toBe('running');
    vi.advanceTimersByTime(pollInterval + 1);
    expect((await refresh(runtime, running)).state).toBe('failed');
    expect(fetch.mock.calls.every(([, options]) => options.method === 'GET')).toBe(true);
  });

  it('rolls back excess reservations and frees abandoned work', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { store } = temp;
    const first = create();
    store.submitted(first.id, { id: 'running' });
    for (let i = 0; i < 7; i++) create();
    expect(create).toThrow(/Wait/);
    vi.advanceTimersByTime(16 * 60_000);
    expect(store.list().jobs.filter((j) => j.state === 'failed')).toHaveLength(7);
    expect(store.get(first.id).state).toBe('running');
    expect(create().state).toBe('submitting');
    vi.advanceTimersByTime(25 * 60 * 60_000);
    expect(store.get(first.id).state).toBe('failed');
  });

  it('continues tracking older tasks and paginates safely when a boundary row is deleted', () => {
    const { store } = temp;
    const first = create();
    store.submitted(first.id, { id: 'active' });
    for (let i = 0; i < 73; i++) store.fail(create().id, 'Stopped');
    const page = store.list();
    expect(page.jobs).toHaveLength(61);
    expect(page.jobs.at(-1)?.id).toBe(first.id);
    store.forget(page.jobs[59]!.id);
    const next = store.list(page.cursor!);
    expect(next.jobs).toHaveLength(14);
    expect(next.cursor).toBeNull();
    expect(new Set([...page.jobs, ...next.jobs].map((job) => job.id)).size).toBe(74);
  });
});

describe('operator policy', () => {
  it('has no external dependency by default', async () => {
    const transport = vi.fn<Transport>();
    await review(settings, [], transport);
    expect(transport).not.toHaveBeenCalled();
  });

  it.each([false, null, 'ok'])(
    'stops before uploading or creating jobs when the decision is %s',
    async (allow) => {
      vi.stubEnv('PHOTTLY_MODERATION_URL', 'https://policy.example.org/check');
      vi.stubEnv('PHOTTLY_MODERATION_KEY', 'private-check');
      const fetch = vi.fn<Transport>(async () => Response.json({ allow }));
      const { store } = temp;
      await expect(
        generate({ store, client: { key, fetch } }, { ...batch(), files: [await photo()] }, 'tab'),
      ).rejects.toMatchObject({ status: allow === false ? 422 : 503 });
      expect(store.list().jobs).toHaveLength(0);
      expect(fetch).toHaveBeenCalledOnce();
      const [endpoint, options] = fetch.mock.calls[0]!;
      expect(endpoint).toBe('https://policy.example.org/check');
      expect(new Headers(options.headers).get('authorization')).toBe('Bearer private-check');
      expect(JSON.stringify(options)).not.toContain(key);
      expect(JSON.parse(String(options.body)).images[0]).toMatch(/^data:image\/jpeg;base64,/);
    },
  );

  it('accepts only an explicit allow response from the configured HTTPS service', async () => {
    vi.stubEnv('PHOTTLY_MODERATION_URL', 'http://policy.example.org');
    const transport = vi.fn<Transport>(async () => Response.json({ allow: true }));
    await expect(review(settings, [], transport)).rejects.toMatchObject({ status: 503 });
    expect(transport).not.toHaveBeenCalled();
    vi.stubEnv('PHOTTLY_MODERATION_URL', 'https://policy.example.org');
    await expect(review(settings, [], transport)).resolves.toBeUndefined();
  });
});

describe('private media library', () => {
  it('decodes, orients, resizes and strips metadata, and rejects invalid input', async () => {
    const original = await sharp(await picture(2100, 512))
      .withMetadata({ orientation: 6 })
      .png()
      .toBuffer();
    const upload = (bytes: Uint8Array, type = 'image/png') =>
      new File([new Uint8Array(bytes)], 'photo', { type });
    const ref = await sanitizeReference(upload(original));
    const meta = await sharp(ref).metadata();
    expect(meta.format).toBe('jpeg');
    expect(meta.height).toBe(1920);
    expect(meta.exif).toBeUndefined();
    await expect(sanitizeReference(upload(original, 'image/jpeg'))).rejects.toThrow();
    await expect(sanitizeReference(upload(await picture(16, 16)))).rejects.toThrow();
    await expect(sanitizeReference(upload(Buffer.from('invalid')))).rejects.toThrow();
  });

  it('serves media, previews, ranges and downloads and removes both files', async () => {
    const { store } = temp;
    const job = create();
    const bytes = await picture(800, 600);
    await saveOutput(store, job, bytes);
    expect(store.favorite(job.id, true).favorite).toBe(true);
    const get = (query = '', options: RequestInit = {}) =>
      serveFile(store, job.id, new Request(url + query, options));
    const source = await get('?reference');
    expect(source.headers.get('content-type')).toBe('image/jpeg');
    expect((await sharp(Buffer.from(await source.arrayBuffer())).metadata()).width).toBe(800);
    const preview = await get('?preview');
    expect(preview.headers.get('content-type')).toBe('image/webp');
    expect((await sharp(Buffer.from(await preview.arrayBuffer())).metadata()).width).toBe(560);
    const head = await get('?download', { method: 'HEAD' });
    expect(head.headers.get('Content-Disposition')).toMatch(/^attachment/);
    expect(head.headers.get('content-length')).toBe(String(bytes.length));
    expect(head.body).toBeNull();
    const partial = await get('', { headers: { Range: 'bytes=0-23' } });
    expect(partial.status).toBe(206);
    expect(partial.headers.get('Content-Range')).toBe('bytes 0-23/' + bytes.length);
    expect(Buffer.from(await partial.arrayBuffer())).toEqual(bytes.subarray(0, 24));
    expect((await get('', { headers: { Range: 'bytes=5-2' } })).status).toBe(416);
    store.forget(job.id);
    await removeFiles(store, job.id);
    expect(readdirSync(store.root).some((path) => path.startsWith(job.id))).toBe(false);
    await expect(get()).rejects.toMatchObject({ status: 404 });
    expect(() => store.path('../other')).toThrow();
  });

  it('rejects unusable results and cleans up if a job is deleted mid-render', async () => {
    const { store } = temp;
    const job = create();
    await expect(saveOutput(store, job, Buffer.from('bad file'))).rejects.toMatchObject({ status: 502 });
    store.forget(job.id);
    await saveOutput(store, job, await picture());
    expect(readdirSync(store.root).some((path) => path.startsWith(job.id))).toBe(false);
    const video = store.reserve(crypto.randomUUID(), fitSettings({ mode: 'video' }), 0, 'server').jobs[0]!;
    await expect(saveOutput(store, video, await picture())).rejects.toMatchObject({ status: 502 });
  });

  it('implements single-range requests used by video players', () => {
    expect(byteRange(null, 100)).toBeNull();
    expect(byteRange('bytes=-20', 100)).toEqual({ start: 80, end: 99 });
    expect(byteRange('bytes=3-', 100)).toEqual({ start: 3, end: 99 });
    expect(byteRange('bytes=12-120', 100)).toEqual({ start: 12, end: 99 });
    for (const range of ['bytes=-', 'bytes=6-3', 'bytes=100-', 'bytes=1-2,4-5', 'bytes=-0']) {
      expect(byteRange(range, 100)).toBe(false);
    }
  });
});
