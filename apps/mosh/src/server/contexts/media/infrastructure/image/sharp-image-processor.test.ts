import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { createSharpImageProcessor } from './sharp-image-processor';
async function tinyPng(width: number, height: number): Promise<Uint8Array> {
  return sharp({ create: { width, height, channels: 3, background: { r: 200, g: 50, b: 50 } } })
    .png()
    .toBuffer();
}
async function tinyRotatedJpeg(): Promise<Uint8Array> {
  const flat = await sharp({
    create: { width: 20, height: 10, channels: 3, background: { r: 10, g: 200, b: 10 } },
  })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
  return flat;
}
describe('createSharpImageProcessor', () => {
  describe('metadata', () => {
    it('reports the pixel dimensions of a decodable image', async () => {
      const processor = createSharpImageProcessor();
      expect(await processor.metadata(await tinyPng(30, 20))).toEqual({ width: 30, height: 20 });
    });
    it('is null for bytes that are not a decodable image', async () => {
      const processor = createSharpImageProcessor();
      expect(await processor.metadata(new Uint8Array([1, 2, 3, 4]))).toBeNull();
    });
  });
  describe('stripExifRotate', () => {
    it('bakes in the EXIF orientation, swapping width and height, and removes the tag', async () => {
      const processor = createSharpImageProcessor();
      const rotated = await processor.stripExifRotate(await tinyRotatedJpeg(), 'image/jpeg');
      expect(rotated.contentType).toBe('image/jpeg');
      const metadata = await sharp(rotated.bytes).metadata();
      expect(metadata.width).toBe(10);
      expect(metadata.height).toBe(20);
      expect(metadata.orientation).toBeUndefined();
    });
    it('keeps the same content type and produces a decodable image for a png', async () => {
      const processor = createSharpImageProcessor();
      const stripped = await processor.stripExifRotate(await tinyPng(15, 15), 'image/png');
      expect(stripped.contentType).toBe('image/png');
      expect(await processor.metadata(stripped.bytes)).toEqual({ width: 15, height: 15 });
    });
    it('passes an unrecognized content type through untouched', async () => {
      const processor = createSharpImageProcessor();
      const bytes = new Uint8Array([1, 2, 3]);
      expect(await processor.stripExifRotate(bytes, 'application/octet-stream')).toEqual({
        bytes,
        contentType: 'application/octet-stream',
      });
    });
  });
  describe('thumbnail', () => {
    it('resizes proportionally to fit the requested width, as webp', async () => {
      const processor = createSharpImageProcessor();
      const thumbnail = await processor.thumbnail(await tinyPng(1000, 500), 200);
      expect(thumbnail.contentType).toBe('image/webp');
      const metadata = await sharp(thumbnail.bytes).metadata();
      expect(metadata.width).toBe(200);
      expect(metadata.height).toBe(100);
    });
    it('never upscales past the source', async () => {
      const processor = createSharpImageProcessor();
      const thumbnail = await processor.thumbnail(await tinyPng(50, 50), 200);
      const metadata = await sharp(thumbnail.bytes).metadata();
      expect(metadata.width).toBe(50);
    });
  });
});
