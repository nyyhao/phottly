import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { previewImage } from './fake-image-model';

describe('local previews', () => {
  it('matches the selected aspect ratio', async () => {
    const preview = await previewImage('Coast', '16:9');
    expect(await sharp(preview).metadata()).toMatchObject({ width: 896, height: 504, format: 'png' });
  });
  it('varies slots and keeps the same task stable on resume', async () => {
    const first = await previewImage('Orbit', '3:4', 'first');
    expect(first.equals(await previewImage('Orbit', '3:4', 'first'))).toBe(true);
    expect(first.equals(await previewImage('Orbit', '3:4', 'second'))).toBe(false);
  });
  it('uses the prompt only as a deterministic seed', async () => {
    const prompt = '<title>example</title>';
    const preview = await previewImage(prompt, '1:1');
    expect(preview.equals(await previewImage(prompt, '1:1'))).toBe(true);
    expect(preview.equals(await previewImage('Snow', '1:1'))).toBe(false);
  });
});
