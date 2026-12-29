import { S3Client } from '@aws-sdk/client-s3';
import type { blobStoreConfig } from './config';
export function createR2Client(config: ReturnType<typeof blobStoreConfig>): S3Client {
  return new S3Client({
    region: 'auto',
    endpoint:
      config.S3_ENDPOINT ?? config.R2_ENDPOINT ?? `https://${config.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    forcePathStyle: config.S3_FORCE_PATH_STYLE,
    credentials: { accessKeyId: config.R2_ACCESS_KEY, secretAccessKey: config.R2_SECRET_KEY },
  });
}
