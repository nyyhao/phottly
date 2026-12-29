import { AppError } from '@/server/kernel/domain/errors';
import type { AssetPurpose } from './vocabulary';
export function invalidAsset(reason: string, details: Record<string, unknown> = {}): AppError {
  return new AppError('invalid', 'media.invalid_asset', reason, { details });
}
export function unsupportedContentType(
  purpose: AssetPurpose,
  contentType: string,
  allowed: readonly string[],
): AppError {
  return new AppError('invalid', 'media.unsupported_content_type', 'This file type is not supported here.', {
    details: { purpose, contentType, allowed },
  });
}
export function fileTooLarge(purpose: AssetPurpose, sizeBytes: number, maxSizeBytes: number): AppError {
  return new AppError('invalid', 'media.file_too_large', 'This file is too large.', {
    details: { purpose, sizeBytes, maxSizeBytes },
  });
}
export function imageDimensionsInvalid(
  purpose: AssetPurpose,
  dimensions: {
    width: number;
    height: number;
  },
  bounds: {
    minDimensionPx: number;
    maxDimensionPx: number;
  },
): AppError {
  return new AppError('invalid', 'media.image_dimensions_invalid', 'This image size is not supported.', {
    details: { purpose, ...dimensions, ...bounds },
  });
}
export function imageNotDecodable(purpose: AssetPurpose): AppError {
  return new AppError('invalid', 'media.image_not_decodable', 'This does not look like a valid image file.', {
    details: { purpose },
  });
}
export function corruptAsset(reason: string, details: Record<string, unknown> = {}): AppError {
  return new AppError('internal', 'media.corrupt_asset', `Stored asset is inconsistent: ${reason}`, { details });
}
