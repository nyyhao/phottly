import { S3Client } from '@aws-sdk/client-s3';
import Stripe from 'stripe';
import type { BlobStore } from '@/server/contexts/media';
import { blobStoreConfig } from '@/server/contexts/media/infrastructure/storage/config';
import { createR2Client } from '@/server/contexts/media/infrastructure/storage/s3-client';
import { createS3BlobStore } from '@/server/contexts/media/infrastructure/storage/s3-blob-store';
import { stripeConfig } from '@/server/contexts/billing/infrastructure/stripe/config';
import type { StripeClient } from '@/server/contexts/billing/infrastructure/stripe/stripe-client';
import type { Clock, IdGenerator, JobQueue, Logger, UnitOfWork } from '@/server/kernel/application/ports';
import type { RateLimiter } from '@/server/kernel/application/rate-limiter';
import { kernelConfig } from '@/server/kernel/infrastructure/config';
import { createDatabase, type Database } from '@/server/kernel/infrastructure/db/client';
import { createPostgresRateLimiter } from '@/server/kernel/infrastructure/db/rate-limiter';
import { createUnitOfWork } from '@/server/kernel/infrastructure/db/unit-of-work';
import { graphileJobQueue } from '@/server/kernel/infrastructure/queue/graphile-job-queue';
import { createLogger } from '@/server/kernel/infrastructure/logger';
import { systemClock, uuidV7Generator } from '@/server/kernel/infrastructure/system';
export type Platform = {
  readonly logger: Logger;
  readonly db: Database;
  readonly uow: UnitOfWork;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly queue: JobQueue;
  readonly rateLimiter: RateLimiter;
  readonly fetch: typeof fetch;
  readonly blobStore: BlobStore;
  readonly r2Client: S3Client;
  readonly r2Bucket: string;
  readonly stripeClient: StripeClient | null;
  close(): Promise<void>;
};
export function createPlatform(): Platform {
  const config = kernelConfig();
  const logger = createLogger({ level: config.LOG_LEVEL, bindings: { app: 'phottly' } });
  const { db, pool } = createDatabase({
    url: config.DATABASE_URL,
    poolMax: config.DATABASE_POOL_MAX,
    applicationName: 'phottly',
  });
  const uow = createUnitOfWork(db);
  const blob = blobStoreConfig();
  const r2Client = createR2Client(blob);
  const blobStore = createS3BlobStore(r2Client, blob.R2_BUCKET);
  const stripeKey = stripeConfig().STRIPE_SECRET_KEY;
  const stripeClient = stripeKey ? new Stripe(stripeKey) : null;
  return {
    logger,
    db,
    uow,
    clock: systemClock,
    ids: uuidV7Generator,
    queue: graphileJobQueue,
    rateLimiter: createPostgresRateLimiter({ db, clock: systemClock }),
    fetch,
    blobStore,
    r2Client,
    r2Bucket: blob.R2_BUCKET,
    stripeClient,
    close: () => pool.end(),
  };
}
