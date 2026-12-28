import type { Provider } from '@/lib/catalog';
import { putFile } from '../network';
import { upstream } from '../errors';
import { bearer, checkEnvelope, record, remoteUrl, requestJson, type Client } from './http';

// References have already been decoded, oriented and re-encoded as plain JPEGs.
export function jpeg(bytes: Buffer) {
  return new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' });
}

async function waveSpeedFile(client: Client, bytes: Buffer, send: typeof putFile) {
  const payload = await requestJson(client, 'https://api.wavespeed.ai/api/v3/media/uploads', {
    headers: bearer(client),
    body: { filename: 'reference.jpg', size: bytes.length, content_type: 'image/jpeg' },
  });
  const data = checkEnvelope(payload);
  const target = record(data.upload);
  if (target.method !== 'PUT') upstream();
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(record(target.headers))) {
    if (typeof v !== 'string' || !/^(content-type|if-none-match|x-amz-[a-z-]+|x-goog-[a-z-]+)$/i.test(k))
      upstream();
    headers[k] = v;
  }
  const download = remoteUrl(data.download_url);
  await send(remoteUrl(target.url), bytes, headers);
  return download;
}

async function upload(client: Client, provider: Provider, bytes: Buffer, send: typeof putFile) {
  if (provider === 'wavespeed') return waveSpeedFile(client, bytes, send);
  if (provider === 'kie' || provider === 'poyo' || provider === 'replicate') {
    const form = new FormData();
    form.set(provider === 'replicate' ? 'content' : 'file', jpeg(bytes), 'reference.jpg');
    if (provider === 'kie') form.set('uploadPath', 'images/references');
    const url =
      provider === 'kie'
        ? 'https://kieai.redpandaai.co/api/file-stream-upload'
        : provider === 'poyo'
          ? 'https://api.poyo.ai/api/common/upload/stream'
          : 'https://api.replicate.com/v1/files';
    const root = await requestJson(client, url, { headers: bearer(client), body: form });
    if (provider === 'replicate') return remoteUrl(record(root.urls).get);
    const data = checkEnvelope(root);
    return remoteUrl(data.downloadUrl ?? data.file_url ?? data.download_url);
  }
  const base64 = bytes.toString('base64');
  return provider === 'bfl' || provider === 'google' ? base64 : `data:image/jpeg;base64,${base64}`;
}

export async function prepareReferences(client: Client, provider: Provider, files: Buffer[], send = putFile) {
  if (provider === 'openai' || provider === 'ideogram') return [];
  return Promise.all(files.map((bytes) => upload(client, provider, bytes, send)));
}
