import { z } from 'zod';
import { defineConfig } from '@/server/kernel/infrastructure/config';
export const blobStoreConfig = defineConfig(
  'media.blobStore',
  z.object({
    R2_ACCOUNT_ID: z.string().min(1),
    R2_ACCESS_KEY: z.string().min(1),
    R2_SECRET_KEY: z.string().min(1),
    R2_BUCKET: z.string().min(1),
    R2_ENDPOINT: z.url().optional(),
    S3_ENDPOINT: z.url().optional(),
    S3_FORCE_PATH_STYLE: z
      .enum(['true', 'false'])
      .optional()
      .transform((value) => value === 'true'),
  }),
);
