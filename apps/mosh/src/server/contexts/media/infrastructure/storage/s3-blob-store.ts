import type { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  type GetObjectCommandOutput,
  type S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { BlobObjectHead, BlobStore } from '../../application/ports';
export function createS3BlobStore(client: S3Client, bucket: string): BlobStore {
  return {
    async put(key, body, contentType) {
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
    },
    async getBytes(key) {
      const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return requireBody(key, response.Body).transformToByteArray();
    },
    async getStream(key): Promise<Readable> {
      const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return requireBody(key, response.Body) as unknown as Readable;
    },
    async delete(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
    async presignGet(key, ttlSeconds, options) {
      return getSignedUrl(
        client,
        new GetObjectCommand({ Bucket: bucket, Key: key, ResponseCacheControl: options?.cacheControl }),
        { expiresIn: ttlSeconds, signingDate: options?.signedAt },
      );
    },
    async head(key): Promise<BlobObjectHead | null> {
      try {
        const response = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        return {
          contentType: response.ContentType ?? 'application/octet-stream',
          sizeBytes: response.ContentLength ?? 0,
        };
      } catch (error) {
        if (isNotFoundError(error)) return null;
        throw error;
      }
    },
    async list(prefix, limit) {
      const objects: {
        key: string;
        sizeBytes: number;
        lastModified: Date;
      }[] = [];
      let continuationToken: string | undefined;
      do {
        const page = await client.send(
          new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: continuationToken }),
        );
        for (const entry of page.Contents ?? []) {
          if (entry.Key === undefined) continue;
          objects.push({
            key: entry.Key,
            sizeBytes: entry.Size ?? 0,
            lastModified: entry.LastModified ?? new Date(0),
          });
        }
        if (objects.length >= limit) return { objects: objects.slice(0, limit), truncated: true };
        continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (continuationToken !== undefined);
      return { objects, truncated: false };
    },
  };
}
function requireBody(
  key: string,
  body: GetObjectCommandOutput['Body'],
): NonNullable<GetObjectCommandOutput['Body']> {
  if (!body) throw new Error(`R2 object has no body: ${key}`);
  return body;
}
function isNotFoundError(error: unknown): boolean {
  const name = (
    error as {
      name?: string;
    } | null
  )?.name;
  if (name === 'NotFound' || name === 'NoSuchKey') return true;
  const status = (
    error as {
      $metadata?: {
        httpStatusCode?: number;
      };
    } | null
  )?.$metadata?.httpStatusCode;
  return status === 404;
}
