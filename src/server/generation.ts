import { z } from 'zod';
import { maxBatchBytes, maxPhotos, problem, settingsSchema, type Job, type Settings } from '@/lib/studio';
import { readBytesWithCap } from './bytes';
import { StudioError, invalid, safeMessage, upstream } from './errors';
import { fileLimit, sanitizeReference, saveOutput } from './media';
import { downloadOutput } from './network';
import { review } from './policy';
import { renderPrompt } from '@/lib/prompts';
import type { Client, ProviderResult } from './providers/http';
import { poll } from './providers/poll';
import { prepareReferences } from './providers/references';
import { submit } from './providers/submit';
import type { Library } from './store';

export async function parseBatch(request: Request) {
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().startsWith('multipart/form-data;')) invalid('Expected a multipart upload.');
  const bytes = await readBytesWithCap(request, maxBatchBytes + 64 * 1024);
  const form = await new Response(new Uint8Array(bytes), { headers: { 'Content-Type': contentType } })
    .formData()
    .catch(() => invalid('Invalid upload.'));
  const batch = z.uuid().parse(form.get('batch'));
  const raw = z.string().max(32000).parse(form.get('settings'));
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    invalid('Invalid generation settings.');
  }
  const settings = settingsSchema.parse(parsed);
  const files = form.getAll('image');
  if (files.length > maxPhotos || files.some((value) => typeof value === 'string'))
    invalid('Invalid reference images.');
  const error = problem(settings, files.length);
  if (error) invalid(error);
  if (files.reduce((sum, file) => sum + (file as File).size, 0) > maxBatchBytes)
    invalid('Keep reference photos under 24 MB total.');
  const credits = form.has('credits')
    ? z.coerce.number().int().positive().parse(form.get('credits'))
    : undefined;
  return { batch, settings, files: files as File[], credits };
}

type Batch = { batch: string; settings: Settings; files: File[]; credits?: number };
export type Runtime = {
  store: Library;
  client: Client;
  download?: typeof downloadOutput;
  schedule?: (work: () => Promise<void>) => void;
};

async function accept(runtime: Runtime, job: Job, result: ProviderResult) {
  const { store } = runtime;
  if (result.kind === 'pending') return;
  if (result.kind === 'queued') return store.submitted(job.id, result.task);
  const bytes =
    result.kind === 'bytes'
      ? result.bytes
      : await (runtime.download ?? downloadOutput)(result.url, fileLimit(job));
  await saveOutput(store, job, bytes);
}

export async function generate(runtime: Runtime, input: Batch, source: Job['keySource']) {
  const { store, client } = runtime;
  const { batch, settings, files } = input;
  const prior = store.batch(batch);
  if (prior.length) return prior;
  const error = problem(settings, files.length);
  if (error) invalid(error);
  store.verifyQuote(settings, input.credits);
  const refs: Buffer[] = [];
  for (const file of files) refs.push(await sanitizeReference(file));
  await review(settings, refs, client.fetch);
  const { created, jobs } = store.reserve(batch, settings, refs.length, source);
  if (!created) return jobs;
  // Keep the HTTP response short even when a provider renders inline.
  const run = () => dispatch(runtime, settings, refs, jobs);
  if (runtime.schedule) {
    runtime.schedule(run);
    return jobs;
  }
  await run();
  return store.batch(batch);
}

async function dispatch(runtime: Runtime, settings: Settings, refs: Buffer[], jobs: Job[]) {
  const { client, store } = runtime;
  try {
    const images = await prepareReferences(client, settings.provider, refs);
    await Promise.all(
      jobs.map(async (job) => {
        try {
          const prompt = renderPrompt(settings, job.index);
          const result = await submit(client, { ...settings, prompt }, images, refs);
          await accept(runtime, job, result);
        } catch (error) {
          store.fail(job.id, safeMessage(error));
        }
      }),
    );
  } catch (error) {
    for (const job of jobs) store.fail(job.id, safeMessage(error));
  }
}

export async function refresh(runtime: Runtime, job: Job) {
  const { store, client } = runtime;
  if (job.state !== 'running') return store.get(job.id);
  const task = store.claim(job.id);
  if (!task) return store.get(job.id);
  try {
    const result = await poll(client, job.settings.provider, task);
    if (result.kind === 'queued') upstream();
    await accept(runtime, job, result);
  } catch (error) {
    // Polling can be retried by ID. Submissions are never retried automatically.
    if (error instanceof StudioError && [409, 429, 503].includes(error.status)) throw error;
    store.fail(job.id, safeMessage(error));
  } finally {
    store.release(job.id);
  }
  return store.get(job.id);
}
