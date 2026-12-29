export const ASSET_MEDIA_TYPES = ['image', 'video', 'json'] as const;
export type MediaType = (typeof ASSET_MEDIA_TYPES)[number];
export const ASSET_ORIGINS = ['upload', 'generation'] as const;
export type AssetOrigin = (typeof ASSET_ORIGINS)[number];
export const ASSET_PURPOSES = ['face', 'reference', 'product', 'inspiration', 'workflow_input', 'output'] as const;
export type AssetPurpose = (typeof ASSET_PURPOSES)[number];
export const UPLOADABLE_PURPOSES = [
  'face',
  'reference',
  'product',
  'inspiration',
  'workflow_input',
] as const satisfies readonly AssetPurpose[];
export type UploadablePurpose = (typeof UPLOADABLE_PURPOSES)[number];
export function isUploadablePurpose(purpose: AssetPurpose): purpose is UploadablePurpose {
  return (UPLOADABLE_PURPOSES as readonly AssetPurpose[]).includes(purpose);
}
export const ASSET_THUMBNAIL_STATUSES = ['none', 'ready', 'failed'] as const;
export type ThumbnailStatus = (typeof ASSET_THUMBNAIL_STATUSES)[number];
