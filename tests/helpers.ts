import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { Library } from '@/server/store';

export function temporaryLibrary() {
  const root = mkdtempSync(join(tmpdir(), 'phottly-test-'));
  const store = new Library(root);
  return {
    store,
    close: () => {
      store.db.close();
      rmSync(root, { recursive: true, force: true });
    },
  };
}

export async function picture(width = 128, height = 128) {
  return sharp({ create: { width, height, channels: 3, background: '#74b899' } })
    .png()
    .toBuffer();
}
export async function photo() {
  return new File([new Uint8Array(await picture())], 'test.png', { type: 'image/png' });
}
