import type { UserId } from '@/server/kernel/domain/brand';
export type BucketObjectStatus =
  'tracked' | 'archived_present' | 'orphan' | 'thumbnail' | 'temp' | 'known' | 'odd';
export type BucketObjectRecord = {
  readonly key: string;
  readonly sizeBytes: number;
  readonly lastModified: Date;
  readonly prefix: string;
  readonly ownerId: UserId | null;
  readonly status: BucketObjectStatus;
};
export type BucketReconciliation = {
  readonly objects: readonly BucketObjectRecord[];
  readonly missingInBucket: readonly {
    readonly objectKey: string;
    readonly ownerId: UserId;
  }[];
  readonly summary: {
    readonly totalObjects: number;
    readonly totalBytes: number;
    readonly byStatus: Record<BucketObjectStatus, number>;
    readonly byPrefix: Record<string, number>;
    readonly missingInBucket: number;
    readonly truncated: boolean;
  };
};
export type TrackedKey = {
  readonly objectKey: string;
  readonly ownerId: UserId;
  readonly archived: boolean;
};
export type ListedObject = {
  readonly key: string;
  readonly sizeBytes: number;
  readonly lastModified: Date;
};
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const MEDIA_PREFIXES = new Set(['assets', 'influencer-assets']);
const MEDIA_OWNER_RE = new RegExp(`^(?:assets|influencer-assets)/(${UUID})/`, 'i');
const TEMP_OWNER_RE = new RegExp(`^temp-images/users/(${UUID})/`, 'i');
const THUMB_RE = /\.thumb\d*\.webp$/i;
const KNOWN_STATIC_PREFIXES = new Set(['blog', 'thumbnails', 'contact-sheets']);
const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|avif|bmp|tiff?)$/i;
export function isImageObjectKey(key: string): boolean {
  return IMAGE_EXT_RE.test(key);
}
function topPrefix(key: string): string {
  const i = key.indexOf('/');
  return i === -1 ? key : key.slice(0, i);
}
function ownerFromKey(key: string): UserId | null {
  const m = key.match(MEDIA_OWNER_RE) ?? key.match(TEMP_OWNER_RE);
  return m ? (m[1]!.toLowerCase() as UserId) : null;
}
function thumbBase(key: string): string | null {
  return THUMB_RE.test(key) ? key.replace(THUMB_RE, '') : null;
}
export function reconcileBucket(
  listed: readonly ListedObject[],
  tracked: readonly TrackedKey[],
  truncated: boolean,
): BucketReconciliation {
  const byKey = new Map<string, TrackedKey>();
  const stems = new Set<string>();
  for (const row of tracked) {
    byKey.set(row.objectKey, row);
    stems.add(row.objectKey.replace(/\.[^./]+$/, ''));
  }
  const listedKeys = new Set(listed.map((o) => o.key));
  const objects: BucketObjectRecord[] = listed.map((o) => {
    const prefix = topPrefix(o.key);
    const row = byKey.get(o.key);
    const ownerId = row?.ownerId ?? ownerFromKey(o.key);
    let status: BucketObjectStatus;
    if (row !== undefined) {
      status = row.archived ? 'archived_present' : 'tracked';
    } else if (MEDIA_PREFIXES.has(prefix)) {
      const base = thumbBase(o.key);
      status = base !== null && stems.has(base) ? 'thumbnail' : 'orphan';
    } else if (prefix === 'temp-images') {
      status = 'temp';
    } else if (KNOWN_STATIC_PREFIXES.has(prefix)) {
      status = 'known';
    } else {
      status = 'odd';
    }
    return { key: o.key, sizeBytes: o.sizeBytes, lastModified: o.lastModified, prefix, ownerId, status };
  });
  const byStatus: Record<BucketObjectStatus, number> = {
    tracked: 0,
    archived_present: 0,
    orphan: 0,
    thumbnail: 0,
    temp: 0,
    known: 0,
    odd: 0,
  };
  const byPrefix: Record<string, number> = {};
  let totalBytes = 0;
  for (const o of objects) {
    byStatus[o.status] += 1;
    byPrefix[o.prefix] = (byPrefix[o.prefix] ?? 0) + 1;
    totalBytes += o.sizeBytes;
  }
  const missingInBucket = tracked
    .filter((row) => !row.archived && !listedKeys.has(row.objectKey))
    .map((row) => ({ objectKey: row.objectKey, ownerId: row.ownerId }));
  return {
    objects,
    missingInBucket,
    summary: {
      totalObjects: objects.length,
      totalBytes,
      byStatus,
      byPrefix,
      missingInBucket: missingInBucket.length,
      truncated,
    },
  };
}
