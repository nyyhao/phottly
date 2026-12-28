import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

// Loaded only by the Playwright server. Each run has an independent library.
const root = mkdtempSync(join(tmpdir(), 'phottly-browser-'));
process.env.PHOTTLY_DATA_DIR = root;
process.on('exit', () => rmSync(root, { recursive: true, force: true }));

const image = await sharp({ create: { width: 256, height: 192, channels: 3, background: '#74b899' } })
  .png()
  .toBuffer();
const video = execFileSync('ffmpeg', [
  '-v',
  'error',
  '-f',
  'lavfi',
  '-i',
  'color=c=0x7754ED:size=128x128:rate=5:duration=1',
  '-an',
  '-c:v',
  'libvpx-vp9',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  'frag_keyframe+empty_moov',
  '-f',
  'mp4',
  'pipe:1',
]);

globalThis.fetch = async (input, init) => {
  const url = typeof input === 'string' || input instanceof URL ? String(input) : input.url;
  if (url !== 'https://generativelanguage.googleapis.com/v1beta/interactions')
    throw new Error('Unexpected upstream in browser test');
  if (init.headers['x-goog-api-key'] !== 'browser-fixture') return new Response(null, { status: 401 });
  const data = JSON.parse(init.body);
  const { type } = data.response_format;
  const bytes = type === 'video' ? video : image;
  if (data.store !== false || !data.input.some((part) => part.type === 'text'))
    throw new Error('Invalid interaction');
  return Response.json({
    status: 'completed',
    steps: [{ type: 'model_output', content: [{ type, data: bytes.toString('base64') }] }],
  });
};
