import { fileTooLarge, imageDimensionsInvalid, unsupportedContentType } from './errors';
import { normalizeContentType } from './object-key';
import type { UploadablePurpose } from './vocabulary';
export type UploadRule = {
  readonly allowedContentTypes: readonly string[];
  readonly maxSizeBytes: number;
  readonly maxDimensionPx: number;
  readonly minDimensionPx: number;
};
const IMAGE_CONTENT_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/avif'] as const;
const STANDARD_IMAGE_RULE: UploadRule = {
  allowedContentTypes: IMAGE_CONTENT_TYPES,
  maxSizeBytes: 20 * 1024 * 1024,
  maxDimensionPx: 8000,
  minDimensionPx: 16,
};
export const UPLOAD_RULES: Readonly<Record<UploadablePurpose, UploadRule>> = {
  face: STANDARD_IMAGE_RULE,
  reference: STANDARD_IMAGE_RULE,
  product: STANDARD_IMAGE_RULE,
  inspiration: STANDARD_IMAGE_RULE,
  workflow_input: STANDARD_IMAGE_RULE,
};
export function assertUploadContentAllowed(
  purpose: UploadablePurpose,
  input: {
    contentType: string;
    sizeBytes: number;
  },
): void {
  const rule = UPLOAD_RULES[purpose];
  const contentType = normalizeContentType(input.contentType);
  if (!rule.allowedContentTypes.includes(contentType)) {
    throw unsupportedContentType(purpose, contentType, rule.allowedContentTypes);
  }
  if (input.sizeBytes > rule.maxSizeBytes) {
    throw fileTooLarge(purpose, input.sizeBytes, rule.maxSizeBytes);
  }
}
export function assertImageDimensionsAllowed(
  purpose: UploadablePurpose,
  dimensions: {
    width: number;
    height: number;
  },
): void {
  const rule = UPLOAD_RULES[purpose];
  if (
    dimensions.width < rule.minDimensionPx ||
    dimensions.height < rule.minDimensionPx ||
    dimensions.width > rule.maxDimensionPx ||
    dimensions.height > rule.maxDimensionPx
  ) {
    throw imageDimensionsInvalid(purpose, dimensions, rule);
  }
}
