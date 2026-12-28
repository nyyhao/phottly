import type { Provider } from '@/lib/catalog';
import { upstream } from '../errors';
import {
  bearer,
  checkEnvelope,
  completed,
  list,
  pending,
  record,
  requestJson,
  taskId,
  text,
  type Client,
  type Json,
  type ProviderResult,
  type Task,
} from './http';

function kieResult(data: Json) {
  const result = data.resultJson ?? data.result_json;
  const direct = list(data.resultUrls)[0];
  if (direct) return completed(direct);
  let parsed: unknown = result;
  if (typeof result === 'string') {
    try {
      parsed = JSON.parse(result);
    } catch {
      upstream();
    }
  }
  return completed(list(record(parsed).resultUrls)[0]);
}

function waiting(state: unknown, expected: string[]) {
  if (expected.includes(text(state).toLowerCase())) return pending;
  return upstream();
}

export async function poll(client: Client, provider: Provider, task: Task): Promise<ProviderResult> {
  const id = taskId(task.id);
  const get = (url: string, headers: Record<string, string> = bearer(client)) =>
    requestJson(client, url, { headers });
  switch (provider) {
    case 'wavespeed': {
      const root = await get(`https://api.wavespeed.ai/api/v3/predictions/${id}/result`);
      const data = checkEnvelope(root);
      if (data.status === 'completed') return completed(list(data.outputs)[0]);
      return waiting(data.status, ['created', 'queued', 'pending', 'processing', 'running']);
    }
    case 'fal': {
      const headers = { Authorization: `Key ${client.key}` };
      if (
        !task.path ||
        !/^\/[a-z\d_.-]+\/[a-z\d_./-]+\/requests\/[a-z\d_-]+$/i.test(task.path) ||
        !task.path.endsWith('/' + id)
      )
        upstream();
      const url = 'https://queue.fal.run' + task.path;
      const status = await get(url + '/status', headers);
      if (status.status !== 'COMPLETED') return waiting(status.status, ['in_queue', 'in_progress']);
      if (status.error) upstream();
      const data = await get(url, headers);
      return completed(record(list(data.images)[0]).url ?? record(data.video).url ?? record(data.image).url);
    }
    case 'kie': {
      const root = await get(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${id}`);
      const data = checkEnvelope(root);
      if (data.state === 'success') return kieResult(data);
      return waiting(data.state, [
        'waiting',
        'queuing',
        'queued',
        'generating',
        'processing',
        'running',
        'pending',
      ]);
    }
    case 'poyo': {
      const data = checkEnvelope(await get(`https://api.poyo.ai/api/generate/status/${id}`));
      if (data.status === 'finished') {
        const file = record(list(data.files)[0]);
        return completed(file.file_url ?? file.url);
      }
      return waiting(data.status, [
        'waiting',
        'queued',
        'not_started',
        'running',
        'processing',
        'pending',
        'generating',
      ]);
    }
    case 'replicate': {
      const root = await get(`https://api.replicate.com/v1/predictions/${id}`);
      if (root.status === 'succeeded')
        return completed(typeof root.output === 'string' ? root.output : list(root.output)[0]);
      return waiting(root.status, ['starting', 'processing']);
    }
    case 'runway': {
      const root = await get(`https://api.dev.runwayml.com/v1/tasks/${id}`, {
        ...bearer(client),
        'X-Runway-Version': '2024-11-06',
      });
      if (root.status === 'SUCCEEDED') return completed(list(root.output)[0]);
      return waiting(root.status, ['pending', 'running', 'throttled', 'waiting']);
    }
    case 'bfl': {
      const origin = task.path ?? 'https://api.bfl.ai';
      if (!/^https:\/\/api(?:\.[a-z0-9-]+)?\.bfl\.ai$/.test(origin)) upstream();
      const root = await get(`${origin}/v1/get_result?id=${id}`, { 'x-key': client.key });
      if (root.status === 'Ready') return completed(record(root.result).sample);
      return waiting(root.status, ['pending', 'processing', 'queued']);
    }
    case 'xai': {
      const root = await get(`https://api.grok.com/v1/videos/${id}`);
      if (root.status === 'done') return completed(record(root.video).url);
      return waiting(root.status, ['pending', 'processing', 'queued', 'in_progress']);
    }
    default:
      return upstream();
  }
}
