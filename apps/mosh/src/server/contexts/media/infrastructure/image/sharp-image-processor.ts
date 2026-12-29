import sharp, { type Sharp } from 'sharp';
import { normalizeContentType } from '../../domain/object-key';
import type { ImageProcessor } from '../../application/ports';
const REENCODE: Readonly<Record<string, (pipeline: Sharp) => Sharp>> = {
  'image/jpeg': (pipeline) => pipeline.jpeg({ quality: 95, chromaSubsampling: '4:4:4', mozjpeg: true }),
  'image/png': (pipeline) => pipeline.png({ compressionLevel: 6 }),
  'image/webp': (pipeline) => pipeline.webp({ quality: 95 }),
  'image/avif': (pipeline) => pipeline.avif({ quality: 50 }),
};
const THUMBNAIL_WEBP_QUALITY = 72;
export function createSharpImageProcessor(): ImageProcessor {
  return {
    async metadata(bytes) {
      try {
        const { width, height } = await sharp(bytes, { failOn: 'none' }).metadata();
        return width && height ? { width, height } : null;
      } catch {
        return null;
      }
    },
    async stripExifRotate(bytes, contentType) {
      const normalized = normalizeContentType(contentType);
      const reencode = REENCODE[normalized];
      if (!reencode) return { bytes, contentType };
      const output = await reencode(sharp(bytes, { failOn: 'none' }).rotate()).toBuffer();
      return { bytes: new Uint8Array(output), contentType: normalized };
    },
    async thumbnail(bytes, width) {
      const output = await sharp(bytes, { failOn: 'none' })
        .rotate()
        .resize({ width, withoutEnlargement: true, fastShrinkOnLoad: true })
        .webp({ quality: THUMBNAIL_WEBP_QUALITY })
        .toBuffer();
      return { bytes: new Uint8Array(output), contentType: 'image/webp' };
    },
  };
}
