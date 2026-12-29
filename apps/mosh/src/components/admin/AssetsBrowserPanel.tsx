'use client';
import { formatBytes, formatDateTime } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Calendar,
  ExternalLink,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  RefreshCw,
  Shield,
  Trash2,
  User,
  Video,
} from '@/components/mosh/icons';
import { adminArchiveAssetResponse, adminListAssetsResponse, type AdminAssetRowResponse } from '@/contracts/media';
import { apiClient, paths } from '@/features/api';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/mosh/alert-dialog';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { ChipGroup, ChipGroupItem } from '@/components/mosh/chips';
import { EmptyState } from '@/components/mosh/empty-state';
import { IconButton } from '@/components/mosh/icon-button';
import { MediaTile } from '@/components/mosh/media-tile';
import { Pagination } from '@/components/mosh/pagination';
import { SearchField } from '@/components/mosh/search-field';
import { Segmented } from '@/components/mosh/segmented';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/mosh/select';
import type { AdminAssetRow, Feedback } from './AssetsBrowserPanel.types';
import { ASSET_KIND_OPTIONS, ASSET_SOURCE_OPTIONS } from './AssetsBrowserPanel.constants';
import { FeedbackBanner, LoadingRow } from './panel-kit';
const PAGE_SIZES = [24, 48, 96];
function kindQuery(kind: string): {
  purpose?: string;
  origin?: string;
  mediaType?: string;
} {
  switch (kind) {
    case 'avatar':
      return { purpose: 'face' };
    case 'persona_angle':
      return { purpose: 'face', origin: 'upload' };
    case 'persona_ref':
      return { purpose: 'reference' };
    case 'photoshoot_frame':
      return { purpose: 'output', mediaType: 'image' };
    case 'video':
      return { mediaType: 'video' };
    default:
      return {};
  }
}
function displayKind(row: AdminAssetRowResponse): string {
  if (row.mediaType === 'video') return 'video';
  switch (row.purpose) {
    case 'face':
      return 'avatar';
    case 'reference':
      return 'persona_ref';
    case 'product':
      return 'product';
    case 'output':
      return 'photoshoot_frame';
    default:
      return row.purpose;
  }
}
function v1AssetToRow(row: AdminAssetRowResponse): AdminAssetRow {
  return {
    id: row.id,
    userId: row.ownerId,
    userEmail: row.userEmail,
    kind: displayKind(row),
    name: row.name,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt,
    previewUrl: row.previewUrl,
    objectKey: row.objectKey,
    sourceGenerationId: row.sourceRunId,
  };
}
export function AssetsBrowserPanel() {
  const [assets, setAssets] = useState<AdminAssetRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<(typeof ASSET_SOURCE_OPTIONS)[number]['value']>('all');
  const [userSearch, setUserSearch] = useState<string>('');
  const [debouncedUserSearch, setDebouncedUserSearch] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(24);
  const cursors = useRef<(string | null | undefined)[]>([null]);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedUserSearch(userSearch.trim());
      setCurrentPage(1);
      cursors.current = [null];
    }, 450);
    return () => clearTimeout(handler);
  }, [userSearch]);
  const loadAssets = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const kind = kindQuery(kindFilter);
      const sourceOrigin =
        sourceFilter === 'uploads' ? 'upload' : sourceFilter === 'generated' ? 'generation' : undefined;
      if (kind.origin !== undefined && sourceOrigin !== undefined && kind.origin !== sourceOrigin) {
        setAssets([]);
        setTotal(0);
        return;
      }
      const filter = {
        ...kind,
        ...(sourceOrigin !== undefined ? { origin: sourceOrigin } : {}),
        ...(debouncedUserSearch ? { user: debouncedUserSearch } : {}),
      };
      let p = currentPage;
      while (p > 1 && cursors.current[p - 1] === undefined) p -= 1;
      let items: AdminAssetRowResponse[] = [];
      let count = 0;
      for (;;) {
        const payload = await apiClient.request({
          method: 'GET',
          path: paths.adminAssets(),
          query: {
            ...filter,
            ...(cursors.current[p - 1] ? { cursor: cursors.current[p - 1] as string } : {}),
            limit: pageSize,
          },
          response: adminListAssetsResponse,
        });
        items = payload.items;
        count = payload.total;
        cursors.current[p] = payload.nextCursor;
        if (p === currentPage || payload.nextCursor === null) break;
        p += 1;
      }
      setAssets(items.map(v1AssetToRow));
      setTotal(count);
    } catch (error) {
      setFeedback({
        type: 'error',
        message: errorMessage(error, 'Failed to load assets.'),
      });
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, kindFilter, sourceFilter, debouncedUserSearch]);
  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);
  const handleDelete = async (assetId: string) => {
    setFeedback(null);
    try {
      await apiClient.request({
        method: 'DELETE',
        path: paths.adminAsset(assetId),
        response: adminArchiveAssetResponse,
      });
      setAssets((prev) => prev.filter((item) => item.id !== assetId));
      setTotal((prev) => Math.max(0, prev - 1));
      setFeedback({ type: 'success', message: 'Asset removed successfully from database and R2.' });
    } catch (error) {
      console.error('Failed to delete asset');
      setFeedback({
        type: 'error',
        message: errorMessage(error, 'Failed to delete asset.'),
      });
      throw error;
    }
  };
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-mosh-muted">
            <Shield className="size-5" />
            <h1 className="mosh-display text-[28px] text-mosh-fg">User uploaded R2 assets</h1>
          </div>
          <p className="max-w-2xl text-[13.5px] leading-relaxed text-mosh-muted">
            Browse and manage all raw user uploads and generation assets stored on Cloudflare R2. Removing an asset
            deletes it from R2 storage and marks it archived in Supabase.
          </p>
        </div>
        <Button variant="soft" size="sm" onClick={() => void loadAssets()} loading={loading}>
          <RefreshCw />
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-mosh-md bg-mosh-raised p-4 ring-1 ring-inset ring-mosh-raised-line">
        <SearchField
          aria-label="Search by user email or ID"
          placeholder="Search by user email or ID…"
          className="min-w-[240px] flex-1"
          value={userSearch}
          onChange={(event) => setUserSearch(event.target.value)}
          onClear={() => setUserSearch('')}
        />

        <ChipGroup
          type="single"
          scroll
          aria-label="Filter by asset kind"
          value={kindFilter}
          onValueChange={(value) => {
            if (!value) return;
            setKindFilter(value);
            setCurrentPage(1);
            cursors.current = [null];
          }}
        >
          {ASSET_KIND_OPTIONS.map((option) => (
            <ChipGroupItem key={option.value} value={option.value} size="sm">
              {option.label}
            </ChipGroupItem>
          ))}
        </ChipGroup>

        <Segmented
          aria-label="Filter by source"
          size="sm"
          className="w-auto"
          options={ASSET_SOURCE_OPTIONS}
          value={sourceFilter}
          onValueChange={(value) => {
            setSourceFilter(value);
            setCurrentPage(1);
            cursors.current = [null];
          }}
        />

        <div className="ml-auto flex items-center gap-2">
          <span className="text-[12.5px] font-semibold text-mosh-muted">Per page</span>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => {
              setPageSize(Number(value));
              setCurrentPage(1);
              cursors.current = [null];
            }}
          >
            <SelectTrigger size="sm" className="w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <p className="text-[13px] font-semibold text-mosh-muted">
        Showing {assets.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}-
        {Math.min(currentPage * pageSize, total)} of {total} assets
      </p>

      <FeedbackBanner feedback={feedback} />

      {loading ? (
        <LoadingRow label="Loading assets…" className="py-32" />
      ) : assets.length === 0 ? (
        <EmptyState
          variant="dashed"
          size="sm"
          illustration={<FolderOpen className="size-10 text-mosh-faint" />}
          title="No assets found"
          description="No R2 assets match your criteria."
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {assets.map((asset) => {
            const isVideo = asset.contentType?.startsWith('video/') || asset.kind === 'video';
            return (
              <div
                key={asset.id}
                className="flex flex-col overflow-hidden rounded-mosh-md bg-mosh-raised ring-1 ring-inset ring-mosh-raised-line"
              >
                {asset.previewUrl ? (
                  <MediaTile
                    aspect="1/1"
                    radius="sm"
                    src={!isVideo ? asset.previewUrl : undefined}
                    video={isVideo ? asset.previewUrl : undefined}
                    alt={asset.name || 'User asset'}
                    topStart={
                      <>
                        <Badge variant="solid" size="sm">
                          {asset.kind}
                        </Badge>
                        {isVideo ? (
                          <Badge variant="soft" size="sm">
                            <Video />
                            Video
                          </Badge>
                        ) : null}
                      </>
                    }
                    topEnd={
                      <IconButton asChild variant="overlay" size="sm" aria-label="Open full size">
                        <a href={asset.previewUrl} target="_blank" rel="noreferrer">
                          <ExternalLink />
                        </a>
                      </IconButton>
                    }
                  />
                ) : (
                  <div className="relative flex aspect-square flex-col items-center justify-center gap-2 rounded-mosh-sm bg-mosh-fg/6 text-mosh-faint">
                    {isVideo ? (
                      <Video className="size-8 opacity-50" />
                    ) : (
                      <ImageIcon className="size-8 opacity-50" />
                    )}
                    <span className="text-[11px] font-semibold">No preview</span>
                    <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                      <Badge variant="solid" size="sm">
                        {asset.kind}
                      </Badge>
                      {isVideo ? (
                        <Badge variant="soft" size="sm">
                          <Video />
                          Video
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                )}

                <div className="flex flex-1 flex-col gap-2.5 p-4 text-[12px]">
                  <div className="space-y-1">
                    <p
                      className="truncate text-[13.5px] font-bold text-mosh-fg"
                      title={asset.name || 'Unnamed asset'}
                    >
                      {asset.name || 'Unnamed asset'}
                    </p>
                    <p
                      className="truncate text-[10.5px] text-mosh-faint"
                      title={asset.contentType || 'unknown type'}
                    >
                      {asset.contentType}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-mosh-line pt-2 text-[10.5px] text-mosh-muted">
                    <span className="flex items-center gap-1">
                      <HardDrive className="size-3 shrink-0" />
                      {formatBytes(asset.sizeBytes)}
                    </span>
                    <span className="flex items-center gap-1 truncate">
                      <Calendar className="size-3 shrink-0" />
                      {formatDateTime(asset.createdAt)}
                    </span>
                  </div>

                  <div className="space-y-1 border-t border-mosh-line pt-2">
                    <span className="flex items-center gap-1 text-[10.5px] text-mosh-muted">
                      <User className="size-3 shrink-0" />
                      Uploaded by
                    </span>
                    <p className="truncate font-mono text-[10.5px] text-mosh-fg" title={asset.userId}>
                      {asset.userEmail || asset.userId}
                    </p>
                    {asset.userEmail ? (
                      <p className="truncate font-mono text-[10.5px] text-mosh-faint" title={asset.userId}>
                        {asset.userId}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1 border-t border-mosh-line pt-2">
                    <p className="text-[10.5px] text-mosh-muted">R2 object</p>
                    <p className="truncate font-mono text-[10.5px] text-mosh-fg" title={asset.objectKey}>
                      {asset.objectKey}
                    </p>
                    {asset.sourceGenerationId ? (
                      <p
                        className="truncate font-mono text-[10.5px] text-mosh-faint"
                        title={asset.sourceGenerationId}
                      >
                        source {asset.sourceGenerationId}
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-auto flex items-center gap-2 pt-2">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="danger" size="sm" className="flex-1">
                          <Trash2 />
                          Remove
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent icon={<Trash2 />}>
                        <AlertDialogTitle>Remove this asset?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Deletes {asset.name || 'this asset'} from R2 storage and marks it archived in Supabase,
                          along with any dependent generations. This can’t be undone.
                        </AlertDialogDescription>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onConfirm={() => handleDelete(asset.id)}>
                            Remove asset
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && total > pageSize ? (
        <div className="flex justify-center border-t border-mosh-line pt-4">
          <Pagination page={currentPage} pageCount={totalPages} onPageChange={setCurrentPage} />
        </div>
      ) : null}
    </div>
  );
}
