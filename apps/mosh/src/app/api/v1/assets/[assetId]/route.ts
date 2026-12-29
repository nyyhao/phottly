import { mediaRoutes } from '@/server/composition/http/media';
export const GET = mediaRoutes.getAsset;
export const PATCH = mediaRoutes.renameAsset;
export const DELETE = mediaRoutes.archiveAsset;
