import type { Settings } from '@/lib/studio';
import { upstream } from '../errors';
import {
  bearer,
  checkEnvelope,
  completed,
  inline,
  list,
  queued,
  record,
  remoteUrl,
  requestJson,
  taskId,
  text,
  type Client,
  type ProviderResult,
} from './http';
import {
  dimensionString,
  bflRequest,
  falRequest,
  kieRequest,
  poyoRequest,
  replicateRequest,
  runwayRequest,
  waveSpeedRequest,
  type Render,
} from './requests';
import { jpeg } from './references';

const geminiModels: Record<string, string> = {
  'nano-banana-3': 'gemini-nano-banana-3',
  'nano-banana-2.1': 'gemini-nano-banana-2.1',
  'nano-banana-2': 'gemini-3.1-flash-image',
  'nano-banana-pro': 'gemini-3-pro-image',
};

async function google(client: Client, r: Render) {
  const video = r.mode === 'video';
  const type = video ? 'video' : 'image';
  const root = await requestJson(client, 'https://generativelanguage.googleapis.com/v1beta/interactions', {
    headers: { 'x-goog-api-key': client.key, 'Api-Revision': '2026-05-20' },
    long: true,
    body: {
      model: video ? r.model : geminiModels[r.model],
      store: false,
      input: [
        ...r.images.map((data) => ({ type: 'image', mime_type: 'image/jpeg', data })),
        { type: 'text', text: r.prompt },
      ],
      response_format: {
        type,
        aspect_ratio: r.ratio,
        ...(video
          ? { duration: r.seconds + 's', resolution: r.resolution }
          : { image_size: r.resolution, mime_type: 'image/png' }),
      },
    },
  });
  const result = list(root.steps)
    .map(record)
    .filter((step) => step.type === 'model_output')
    .flatMap((step) => list(step.content).map(record))
    .find((part) => part.type === type);
  return inline(result?.data);
}

function imageBody(fields: Record<string, string>, files: Buffer[], name: string) {
  if (!files.length) return fields;
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  files.forEach((bytes, index) => form.append(name, jpeg(bytes), `reference-${index}.jpg`));
  return form;
}

async function ideogram(client: Client, r: Render, files: Buffer[]) {
  const body = imageBody({ prompt: r.prompt, size: dimensionString(r), quality: 'medium' }, files, 'images');
  const root = await requestJson(client, 'https://api.ideogram.ai/v2/image/generate/ideogram-4-6', {
    headers: { 'Api-Key': client.key },
    body,
    long: true,
  });
  return completed(record(list(root.data)[0]).url);
}

async function openAI(client: Client, r: Render, files: Buffer[]) {
  const size = r.ratio === '2:3' ? '1024x1536' : r.ratio === '3:2' ? '1536x1024' : '1024x1024';
  const fields = { model: r.model, prompt: r.prompt, size, quality: 'medium', output_format: 'png' };
  const edit = files.length > 0;
  const root = await requestJson(
    client,
    'https://api.openai.com/v1/images/' + (edit ? 'edits' : 'generations'),
    {
      headers: bearer(client),
      body: imageBody(fields, files, 'image[]'),
      long: true,
    },
  );
  return inline(record(list(root.data)[0]).b64_json);
}

async function grok(client: Client, r: Render) {
  const video = r.mode === 'video';
  const [image] = r.images;
  const route = video ? 'videos/generations' : image ? 'images/edits' : 'images/generations';
  const root = await requestJson(client, 'https://api.grok.com/v1/' + route, {
    headers: bearer(client),
    long: !video,
    body: {
      model: r.model,
      prompt: r.prompt,
      resolution: r.resolution.toLowerCase(),
      ...(video ? { duration: r.seconds } : {}),
      ...(image
        ? { image: video ? { url: image } : { url: image, type: 'image_url' } }
        : { aspect_ratio: r.ratio }),
    },
  });
  if (video) return queued(root.request_id);
  const data = record(list(root.data)[0]);
  return data.b64_json ? inline(data.b64_json) : completed(data.url);
}

function falResultPath(root: Record<string, unknown>, model: string, id: string) {
  // fal groups subpaths under a queue. Only the matching queue path is retained.
  const base = model.split('/').slice(0, 2).join('/');
  const path = `/${base}/requests/${id}`;
  if (!root.response_url && !root.status_url) return path;
  const url = new URL(remoteUrl(root.response_url ?? root.status_url));
  const result = url.pathname.replace(/\/status$/, '');
  if (url.hostname !== 'queue.fal.run' || (result !== path && result !== `/${model}/requests/${id}`))
    upstream();
  return result;
}

export async function submit(
  client: Client,
  settings: Settings,
  images: string[],
  files: Buffer[],
): Promise<ProviderResult> {
  const r = { ...settings, images };
  const headers = bearer(client);
  switch (r.provider) {
    case 'ideogram':
      return ideogram(client, r, files);
    case 'openai':
      return openAI(client, r, files);
    case 'google':
      return google(client, r);
    case 'xai':
      return grok(client, r);
    case 'wavespeed': {
      const { model, input } = waveSpeedRequest(r);
      const root = await requestJson(client, `https://api.wavespeed.ai/api/v3/${model}`, {
        headers,
        body: input,
      });
      return queued(checkEnvelope(root).id);
    }
    case 'fal': {
      const { model, input } = falRequest(r);
      const root = await requestJson(client, `https://queue.fal.run/${model}`, {
        headers: { Authorization: `Key ${client.key}`, 'X-Fal-Store-IO': '0' },
        body: input,
      });
      const id = taskId(root.request_id);
      return queued(id, falResultPath(root, model, id));
    }
    case 'kie':
    case 'poyo': {
      const kie = r.provider === 'kie';
      const url = kie
        ? 'https://api.kie.ai/api/v1/jobs/createTask'
        : 'https://api.poyo.ai/api/generate/submit';
      const body = kie ? kieRequest(r) : poyoRequest(r);
      const root = await requestJson(client, url, { headers, body: { ...body } });
      let data = checkEnvelope(root);
      if (typeof root.data === 'string') {
        try {
          data = record(JSON.parse(root.data));
        } catch {
          upstream();
        }
      }
      return queued(data.taskId ?? data.task_id ?? root.taskId ?? root.task_id);
    }
    case 'replicate': {
      const { model, input } = replicateRequest(r);
      const root = await requestJson(client, `https://api.replicate.com/v1/models/${model}/predictions`, {
        headers,
        body: { input },
      });
      return queued(root.id);
    }
    case 'runway': {
      const { model, input } = runwayRequest(r);
      const root = await requestJson(client, `https://api.dev.runwayml.com/v1/${model}`, {
        headers: { ...headers, 'X-Runway-Version': '2024-11-06' },
        body: input,
      });
      return queued(root.id);
    }
    case 'bfl': {
      const { model, input } = bflRequest(r);
      const root = await requestJson(client, `https://api.bfl.ai/v1/${model}`, {
        headers: { 'x-key': client.key },
        body: input,
      });
      const id = taskId(root.id);
      const path = text(root.polling_url);
      if (!path) return queued(id);
      const poll = new URL(remoteUrl(path));
      if (
        !/^api(?:\.[a-z0-9-]+)?\.bfl\.ai$/.test(poll.hostname) ||
        poll.pathname !== '/v1/get_result' ||
        poll.searchParams.get('id') !== id
      )
        upstream();
      return queued(id, poll.origin);
    }
  }
}
