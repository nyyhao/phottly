'use client';
import { formatBytes, formatDateTime } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import { useState, useCallback, useRef, useEffect, useEffectEvent } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Archive,
  Clock,
  FileText,
  FileWarning,
  HardDrive,
  HelpCircle,
  ImageIcon,
  Layers,
  RefreshCw,
  ShieldCheck,
} from '@/components/mosh/icons';
import { cn } from '@/lib/utils';
import { apiClient } from '@/features/api/client';
import { paths } from '@/features/api/paths';
import { adminBucketScanResponse, type BucketObjectStatus } from '@/contracts/admin';
import { Alert, AlertContent, AlertDescription, AlertIcon, AlertTitle } from '@/components/mosh/alert';
import { Badge, type BadgeProps } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { Checkbox } from '@/components/mosh/checkbox';
import { EmptyState } from '@/components/mosh/empty-state';
import { Field } from '@/components/mosh/field';
import { MediaTile } from '@/components/mosh/media-tile';
import { SearchField } from '@/components/mosh/search-field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/mosh/select';
import { Spinner } from '@/components/mosh/spinner';
type R2Status = BucketObjectStatus;
interface R2ObjectRecord {
  key: string;
  size: number;
  lastModified: string;
  prefix: string;
  ownerUid: string | null;
  status: R2Status;
  previewUrl?: string;
}
interface ReconcileSummary {
  totalR2: number;
  totalBytes: number;
  byStatus: Record<R2Status, number>;
  byPrefix: Record<string, number>;
  missingInR2: number;
  capped: boolean;
}
interface ApiResult {
  summary: ReconcileSummary;
  missingInR2: {
    object_key: string;
    user_id: string;
  }[];
  objects: R2ObjectRecord[];
  filteredTotal: number;
  offset: number;
  limit: number;
  hasMore: boolean;
}
const PAGE = 48;
function v1ScanToApiResult(data: ReturnType<typeof adminBucketScanResponse.parse>): ApiResult {
  return {
    summary: {
      totalR2: data.summary.totalObjects,
      totalBytes: data.summary.totalBytes,
      byStatus: data.summary.byStatus as ReconcileSummary['byStatus'],
      byPrefix: data.summary.byPrefix,
      missingInR2: data.summary.missingInBucket,
      capped: data.summary.truncated,
    },
    missingInR2: data.missingInBucket.map((m) => ({ object_key: m.objectKey, user_id: m.ownerId })),
    objects: data.objects.map((o) => ({
      key: o.key,
      size: o.sizeBytes,
      lastModified: o.lastModified,
      prefix: o.prefix,
      ownerUid: o.ownerId,
      status: o.status,
      previewUrl: o.previewUrl ?? undefined,
    })),
    filteredTotal: data.filteredTotal,
    offset: data.offset,
    limit: data.limit,
    hasMore: data.hasMore,
  };
}
const STATUS_META: Record<
  R2Status,
  {
    label: string;
    variant: BadgeProps['variant'];
    icon: typeof ShieldCheck;
  }
> = {
  tracked: { label: 'Tracked', variant: 'soft', icon: ShieldCheck },
  archived_present: { label: 'Archived', variant: 'warn', icon: Archive },
  orphan: { label: 'Orphan', variant: 'danger', icon: AlertTriangle },
  temp: { label: 'Temp', variant: 'soft', icon: Clock },
  known: { label: 'Known', variant: 'outline', icon: ShieldCheck },
  thumbnail: { label: 'Thumb', variant: 'outline', icon: Layers },
  odd: { label: 'Odd', variant: 'danger', icon: HelpCircle },
};
const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'orphan', label: '⚠️ Orphans only' },
  { value: 'odd', label: '❓ Odd prefix only' },
  { value: 'archived_present', label: '🗑️ Archived-but-present' },
  { value: 'tracked', label: 'Tracked' },
  { value: 'thumbnail', label: 'Thumbnails (derived)' },
  { value: 'temp', label: 'temp-images' },
  { value: 'known', label: 'Known app' },
];
const SINCE_OPTIONS = [
  { value: '7d', label: 'Last 7 days' },
  { value: '1d', label: 'Last 24h' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'all', label: 'All time' },
];
function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: 'danger' | 'warn' | 'ok';
}) {
  return (
    <div
      className={cn(
        'rounded-mosh-sm p-3 ring-1 ring-inset',
        tone === 'danger'
          ? 'bg-mosh-danger-soft ring-mosh-danger-text/25'
          : tone === 'warn'
            ? 'bg-mosh-warn-soft ring-mosh-warn-text/25'
            : 'bg-mosh-raised ring-mosh-raised-line',
      )}
    >
      <p className="mosh-kicker text-[10px] text-mosh-faint">{label}</p>
      <p
        className={cn(
          'mt-1 text-[19px] font-extrabold tabular-nums',
          tone === 'danger' ? 'text-mosh-danger-text' : tone === 'warn' ? 'text-mosh-warn-text' : 'text-mosh-fg',
        )}
      >
        {value}
      </p>
    </div>
  );
}
export function R2ForensicPanel() {
  const [objects, setObjects] = useState<R2ObjectRecord[]>([]);
  const [summary, setSummary] = useState<ReconcileSummary | null>(null);
  const [missing, setMissing] = useState<
    {
      object_key: string;
      user_id: string;
    }[]
  >([]);
  const [filteredTotal, setFilteredTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('all');
  const [since, setSince] = useState('7d');
  const [user, setUser] = useState('');
  const [showThumbs, setShowThumbs] = useState(false);
  const reqId = useRef(0);
  const fetchPage = useCallback(
    async (offset: number, refresh: boolean) => {
      const myReq = ++reqId.current;
      setLoading(true);
      if (offset === 0) setError(null);
      try {
        const query: Record<string, string> = { status, since, limit: String(PAGE), offset: String(offset) };
        if (user.trim()) query.user = user.trim();
        if (showThumbs) query.thumbs = 'show';
        if (refresh) query.refresh = '1';
        const data: ApiResult = v1ScanToApiResult(
          await apiClient.request({
            method: 'GET',
            path: paths.adminBucketScan(),
            query,
            response: adminBucketScanResponse,
          }),
        );
        if (myReq !== reqId.current) return;
        setSummary(data.summary);
        setFilteredTotal(data.filteredTotal);
        setHasMore(data.hasMore);
        if (offset === 0) {
          setObjects(data.objects);
          setMissing(data.missingInR2);
        } else {
          setObjects((prev) => [...prev, ...data.objects]);
        }
        setScanned(true);
      } catch (e) {
        if (myReq === reqId.current) {
          setError(errorMessage(e, 'Scan failed'));
        }
      } finally {
        if (myReq === reqId.current) setLoading(false);
      }
    },
    [status, since, user, showThumbs],
  );
  const refreshResults = useEffectEvent(() => {
    if (!scanned) return;
    setObjects([]);
    fetchPage(0, false);
  });
  useEffect(() => {
    refreshResults();
  }, [status, since, showThumbs]);
  const sentinel = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading) fetchPage(objects.length, false);
      },
      { rootMargin: '600px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading, objects.length, fetchPage]);
  const s = summary;
  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <HardDrive className="size-5 text-mosh-muted" />
        <h1 className="mosh-display text-[22px] text-mosh-fg">R2 storage — forensic view</h1>
        <span className="text-[11px] text-mosh-faint">
          reconciles R2 against the assets table · read-only · infinite scroll
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <Field label="Status" className="w-auto">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger size="sm" className="w-[190px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Window" className="w-auto">
          <Select value={since} onValueChange={setSince}>
            <SelectTrigger size="sm" className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SINCE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="User / key contains" className="w-auto">
          <SearchField
            size="sm"
            aria-label="User or key contains"
            placeholder="uid or key… (Enter)"
            className="w-[220px]"
            value={user}
            onChange={(event) => setUser(event.target.value)}
            onSearch={() => {
              setObjects([]);
              fetchPage(0, false);
            }}
          />
        </Field>
        <label className="inline-flex items-center gap-2 pb-2.5 text-[12.5px] font-semibold text-mosh-muted">
          <Checkbox
            size="sm"
            checked={showThumbs}
            onCheckedChange={(checked) => setShowThumbs(checked === true)}
          />
          Show thumbnails
        </label>
        <Button
          size="sm"
          loading={loading}
          onClick={() => {
            setObjects([]);
            fetchPage(0, true);
          }}
        >
          <RefreshCw />
          {scanned ? 'Re-scan R2' : 'Scan R2'}
        </Button>
      </div>

      {error ? (
        <Alert variant="danger">
          <AlertIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {s ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          <StatCard label="Total on R2" value={s.totalR2} />
          <StatCard label="Size" value={formatBytes(s.totalBytes)} />
          <StatCard label="Orphans" value={s.byStatus.orphan} tone={s.byStatus.orphan > 0 ? 'danger' : 'ok'} />
          <StatCard label="Odd prefix" value={s.byStatus.odd} tone={s.byStatus.odd > 0 ? 'danger' : 'ok'} />
          <StatCard label="Missing on R2" value={s.missingInR2} tone={s.missingInR2 > 0 ? 'warn' : 'ok'} />
          <StatCard
            label="Archived-present"
            value={s.byStatus.archived_present}
            tone={s.byStatus.archived_present > 0 ? 'warn' : 'ok'}
          />
          <StatCard label="Tracked" value={s.byStatus.tracked} tone="ok" />
        </div>
      ) : null}
      {s?.capped ? (
        <Alert variant="warn">
          <AlertIcon />
          <AlertDescription>
            Scan hit the 200k-object cap — results are partial. Narrow with a prefix.
          </AlertDescription>
        </Alert>
      ) : null}

      {missing.length > 0 ? (
        <Alert variant="warn">
          <AlertIcon>
            <FileWarning />
          </AlertIcon>
          <AlertContent>
            <AlertTitle>DB rows whose R2 object is missing ({s?.missingInR2})</AlertTitle>
            <div
              className="mosh-scroll mt-2 max-h-40 space-y-1 overflow-auto text-[11px] text-mosh-muted"
              data-lenis-prevent
            >
              {missing.map((m) => (
                <div key={m.object_key} className="font-mono">
                  {m.object_key} <span className="text-mosh-faint">· {m.user_id}</span>
                </div>
              ))}
            </div>
          </AlertContent>
        </Alert>
      ) : null}

      {scanned ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {objects.map((o) => {
              const meta = STATUS_META[o.status];
              const Icon = meta.icon;
              const danger = o.status === 'orphan' || o.status === 'odd';
              const fileName = o.key.split('/').slice(-1)[0];
              const badge = (
                <Badge variant={meta.variant} size="sm">
                  <Icon />
                  {meta.label}
                </Badge>
              );
              return (
                <div
                  key={o.key}
                  className={cn(
                    'overflow-hidden rounded-mosh-sm ring-1 ring-inset',
                    danger ? 'ring-2 ring-mosh-danger-text/50' : 'ring-mosh-raised-line',
                  )}
                >
                  {o.previewUrl ? (
                    <MediaTile aspect="1/1" radius="sm" src={o.previewUrl} alt="" topStart={badge} />
                  ) : (
                    <div className="relative flex aspect-square flex-col items-center justify-center gap-1 bg-mosh-fg/6 text-mosh-faint">
                      {/\.(json|txt|md)$/i.test(o.key) ? (
                        <FileText className="size-7" />
                      ) : (
                        <ImageIcon className="size-7" />
                      )}
                      <span className="text-[10px] font-semibold">No preview</span>
                      <div className="absolute left-1.5 top-1.5">{badge}</div>
                    </div>
                  )}
                  <div className="space-y-0.5 bg-mosh-raised p-2">
                    <div className="truncate font-mono text-[10px] text-mosh-fg" title={o.key}>
                      {fileName}
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-mosh-faint">
                      <span>
                        {o.ownerUid ? (
                          <Link href={`/admin/users?user=${o.ownerUid}`} className="font-mono hover:text-mosh-fg">
                            {o.ownerUid.slice(0, 8)}…
                          </Link>
                        ) : (
                          '—'
                        )}
                      </span>
                      <span>{formatBytes(o.size)}</span>
                    </div>
                    <div className="text-[10px] text-mosh-faint">{formatDateTime(o.lastModified)}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div ref={sentinel} className="flex items-center justify-center py-6 text-[11px] text-mosh-faint">
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <Spinner size="sm" /> loading…
              </span>
            ) : hasMore ? (
              'scroll for more'
            ) : (
              `${objects.length} of ${filteredTotal} shown${filteredTotal === 0 ? ' — nothing matches this filter' : ''}`
            )}
          </div>
        </>
      ) : null}

      {!scanned && !loading && !error ? (
        <EmptyState
          variant="dashed"
          size="sm"
          doodle="circle"
          title="Nothing scanned yet"
          description="Hit “Scan R2” to reconcile storage against the database."
        />
      ) : null}
    </div>
  );
}
