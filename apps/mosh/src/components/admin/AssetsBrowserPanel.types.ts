export type { Feedback } from './panel-kit';
export type AdminAssetRow = {
  id: string;
  userId: string;
  userEmail: string | null;
  kind: string;
  name: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  createdAt: string;
  previewUrl: string | null;
  objectKey: string;
  sourceGenerationId: string | null;
};
