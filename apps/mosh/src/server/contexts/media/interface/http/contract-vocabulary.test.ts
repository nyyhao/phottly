import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  assetOriginSchema,
  assetPurposeSchema,
  deliveryVariantSchema,
  mediaTypeSchema,
  thumbnailStatusSchema,
  uploadablePurposeSchema,
} from '@/contracts/media';
import type { DeliveryVariant } from '../../application/get-delivery-url';
import {
  ASSET_MEDIA_TYPES,
  ASSET_ORIGINS,
  ASSET_PURPOSES,
  ASSET_THUMBNAIL_STATUSES,
  UPLOADABLE_PURPOSES,
} from '../../domain/vocabulary';
describe('media contract vocabularies match the domain', () => {
  it.each([
    ['media type', mediaTypeSchema.options, ASSET_MEDIA_TYPES],
    ['origin', assetOriginSchema.options, ASSET_ORIGINS],
    ['purpose', assetPurposeSchema.options, ASSET_PURPOSES],
    ['uploadable purpose', uploadablePurposeSchema.options, UPLOADABLE_PURPOSES],
    ['thumbnail status', thumbnailStatusSchema.options, ASSET_THUMBNAIL_STATUSES],
  ] as const)('%s', (_name, contractValues, domainValues) => {
    expect([...contractValues].sort()).toEqual([...domainValues].sort());
  });
  it('delivery variant, which the application declares only as a type', () => {
    expectTypeOf<(typeof deliveryVariantSchema.options)[number]>().toEqualTypeOf<DeliveryVariant>();
  });
});
