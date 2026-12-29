import { describe, expect, it } from 'vitest';
import { assertImageDimensionsAllowed, assertUploadContentAllowed } from './upload-rules';
describe('assertUploadContentAllowed', () => {
  it('accepts an allowed content type within the size limit', () => {
    expect(() => assertUploadContentAllowed('face', { contentType: 'image/png', sizeBytes: 1024 })).not.toThrow();
  });
  it('is case- and parameter-insensitive about the content type', () => {
    expect(() =>
      assertUploadContentAllowed('face', { contentType: 'IMAGE/PNG; charset=binary', sizeBytes: 1024 }),
    ).not.toThrow();
  });
  it('rejects an unsupported content type', () => {
    expect(() => assertUploadContentAllowed('face', { contentType: 'image/gif', sizeBytes: 1024 })).toThrow(
      expect.objectContaining({ code: 'media.unsupported_content_type' }),
    );
  });
  it('rejects a video content type for every uploadable purpose', () => {
    expect(() =>
      assertUploadContentAllowed('workflow_input', { contentType: 'video/mp4', sizeBytes: 1024 }),
    ).toThrow(expect.objectContaining({ code: 'media.unsupported_content_type' }));
  });
  it('rejects a file over the size limit', () => {
    expect(() =>
      assertUploadContentAllowed('product', { contentType: 'image/webp', sizeBytes: 21 * 1024 * 1024 }),
    ).toThrow(expect.objectContaining({ code: 'media.file_too_large' }));
  });
});
describe('assertImageDimensionsAllowed', () => {
  it('accepts dimensions inside the range', () => {
    expect(() => assertImageDimensionsAllowed('reference', { width: 1024, height: 768 })).not.toThrow();
  });
  it('rejects a degenerate image', () => {
    expect(() => assertImageDimensionsAllowed('reference', { width: 4, height: 4 })).toThrow(
      expect.objectContaining({ code: 'media.image_dimensions_invalid' }),
    );
  });
  it('rejects an image over the max dimension', () => {
    expect(() => assertImageDimensionsAllowed('reference', { width: 9000, height: 100 })).toThrow(
      expect.objectContaining({ code: 'media.image_dimensions_invalid' }),
    );
  });
});
