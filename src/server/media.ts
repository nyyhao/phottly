import { createReadStream } from 'node:fs';
import { stat, unlink, writeFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import sharp, { type Sharp } from 'sharp';
import { imageTypes, maxUploadBytes, outputKind, type Job } from '@/lib/studio';
import { StudioError, invalid, upstream } from './errors';
import type { Library } from './store';

async function referenceBytes(source: Sharp) {
  const jpeg = await source
    .rotate()
    .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: 'white' })
    .jpeg({ quality: 90, mozjpeg: true })
    .toBuffer();
  if (jpeg.length > 3 * 1024 * 1024) throw new Error();
  return jpeg;
}

export async function sanitizeReference(file: File) {
  if (!file.size || file.size > maxUploadBytes || !imageTypes.includes(file.type))
    invalid('Use a JPG, PNG or WebP under 10 MB.');
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const source = sharp(bytes, { limitInputPixels: 40_000_000, failOn: 'warning' });
    const { format, width, height, pages } = await source.metadata();
    if (
      !['png', 'jpeg', 'webp'].includes(format) ||
      file.type !== 'image/' + format ||
      (pages ?? 1) !== 1 ||
      Math.min(width, height) < 64
    )
      throw new Error();
    return await referenceBytes(source);
  } catch {
    invalid('Use a valid still image, at least 64 pixels on each side and under 40 megapixels.');
  }
}

export const fileLimit = (job: Job) => (outputKind(job.settings.mode) === 'image' ? 36 : 192) * 1024 * 1024;

async function inspectOutput(bytes: Buffer, job: Job) {
  if (bytes.length > fileLimit(job)) upstream('The result exceeds the studio size limit.');
  if (outputKind(job.settings.mode) === 'video') {
    const box = bytes.subarray(4, 8).toString('ascii');
    const brand = bytes.subarray(8, 12).toString('ascii');
    if (bytes.length < 24 || box !== 'ftyp' || !/^(?:iso[0-9m]|mp4[12v]|avc1|M4V |dash|MSNV)$/.test(brand))
      upstream('The provider did not return an MP4 video.');
    return { mime: 'video/mp4' };
  }
  try {
    const photo = sharp(bytes, { limitInputPixels: 70_000_000, failOn: 'warning' });
    const meta = await photo.metadata();
    if (!['png', 'jpeg', 'webp'].includes(meta.format) || (meta.pages ?? 1) !== 1) throw new Error();
    const preview = await photo
      .rotate()
      .resize(560, 560, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    return { mime: 'image/' + meta.format, preview };
  } catch {
    upstream('The provider did not return a readable still image.');
  }
}

export async function removeFiles(store: Library, id: string) {
  for (const path of [store.path(id), store.path(id, true)]) {
    try {
      await unlink(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}

export async function saveOutput(store: Library, job: Job, bytes: Buffer) {
  const { mime, preview } = await inspectOutput(bytes, job);
  try {
    await writeFile(store.path(job.id), bytes, { mode: 0o600 });
    if (preview) await writeFile(store.path(job.id, true), preview, { mode: 0o600 });
    if (!store.ready(job.id, mime)) await removeFiles(store, job.id);
  } catch (error) {
    await removeFiles(store, job.id);
    throw error;
  }
}

export function byteRange(header: string | null, size: number) {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return false;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return start > end || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) ? false : { start, end };
}

export async function serveFile(store: Library, id: string, request: Request) {
  const job = store.get(id);
  if (job.state !== 'ready' || !job.mime) throw new StudioError(404, 'The output is not available.');
  const url = new URL(request.url);
  if (url.searchParams.has('reference')) {
    if (job.mime === 'video/mp4') invalid('Choose a still image to use as a reference.');
    const bytes = await referenceBytes(sharp(store.path(id), { limitInputPixels: 70_000_000 }));
    return new Response(request.method === 'HEAD' ? null : new Uint8Array(bytes), {
      headers: { 'Content-Type': 'image/jpeg', 'Content-Length': String(bytes.length) },
    });
  }
  const preview = job.mime !== 'video/mp4' && url.searchParams.has('preview');
  const path = store.path(id, preview);
  const mime = preview ? 'image/webp' : job.mime;
  const { size } = await stat(path);
  const range = byteRange(request.headers.get('range'), size);
  if (range === false)
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  const headers = new Headers({
    'Content-Type': mime,
    'Accept-Ranges': 'bytes',
    'Content-Length': String(range ? range.end - range.start + 1 : size),
    'Content-Disposition': `${url.searchParams.has('download') ? 'attachment' : 'inline'}; filename="phottly-${id}.${mime.split('/')[1]}"`,
    'Content-Security-Policy': "default-src 'none'; sandbox",
  });
  if (range) headers.set('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
  const body = request.method === 'HEAD' ? null : Readable.toWeb(createReadStream(path, range ?? {}));
  return new Response(body as ReadableStream<Uint8Array> | null, { status: range ? 206 : 200, headers });
}
