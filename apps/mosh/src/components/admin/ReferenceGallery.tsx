'use client';
import { formatDateTime } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import { useState, useEffect } from 'react';
import { Image as ImageIcon, Trash2 } from '@/components/mosh/icons';
import { apiClient, paths } from '@/features/api';
import { adminListAssetsResponse, type AdminAssetRowResponse } from '@/contracts/media';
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
import { Alert, AlertContent, AlertDescription, AlertIcon, AlertTitle } from '@/components/mosh/alert';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { EmptyState } from '@/components/mosh/empty-state';
import { MediaTile } from '@/components/mosh/media-tile';
import { FeedbackBanner, type Feedback } from './panel-kit';
type ReferenceImageCard = {
  assetId: string;
  contentType: string;
  expiresAt: number;
  fileName: string;
  signedUrl: string;
  token: string;
  userId: string | null;
  uploadedAt: number;
  originLabel: string;
  contextId: string;
};
function v1AssetToCard(row: AdminAssetRowResponse): ReferenceImageCard {
  return {
    assetId: row.id,
    contentType: row.contentType,
    expiresAt: row.expiresAt ? Date.parse(row.expiresAt) : 0,
    fileName: row.id,
    signedUrl: row.previewUrl ?? '',
    token: '',
    userId: row.ownerId,
    uploadedAt: Date.parse(row.createdAt),
    originLabel: row.origin === 'upload' ? 'UGC Upload' : 'Reference',
    contextId: row.sourceRunId ?? '',
  };
}
export function ReferenceGallery() {
  const [items, setItems] = useState<ReferenceImageCard[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const payload = await apiClient.request({
          method: 'GET',
          path: paths.adminAssets(),
          query: { purpose: 'reference', since, limit: 60 },
          response: adminListAssetsResponse,
        });
        if (cancelled) return;
        const now = Date.now();
        setItems(
          payload.items
            .filter((row) => row.expiresAt === null || Date.parse(row.expiresAt) > now)
            .map(v1AssetToCard),
        );
      } catch (error) {
        if (!cancelled)
          setFeedback({ type: 'error', message: errorMessage(error, 'Failed to load reference images.') });
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const handleDelete = async (assetId: string) => {
    setFeedback(null);
    try {
      await apiClient.request({ method: 'DELETE', path: paths.adminAsset(assetId) });
      setItems((prev) => prev.filter((item) => item.assetId !== assetId));
      setFeedback({ type: 'success', message: 'Reference image removed.' });
    } catch (error) {
      console.error('Failed to delete reference image');
      const message = errorMessage(error, 'Failed to delete reference image.');
      setFeedback({ type: 'error', message });
      throw error;
    }
  };
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-mosh-muted">
          <ImageIcon className="size-5" />
          <h1 className="mosh-display text-[28px] text-mosh-fg">Live reference uploads</h1>
        </div>
        <p className="max-w-2xl text-[13.5px] leading-relaxed text-mosh-muted">
          Showing all stored reference images from the past 24 hours that are still valid.
        </p>
      </div>

      <FeedbackBanner feedback={feedback} />

      {!loaded ? null : items.length === 0 ? (
        <EmptyState
          variant="dashed"
          size="sm"
          doodle="circle"
          title="No reference uploads"
          description="No active reference uploads in the last 24 hours."
        />
      ) : (
        <>
          <Alert variant="info">
            <AlertIcon />
            <AlertContent>
              <AlertTitle>{items.length} reference assets</AlertTitle>
              <AlertDescription>
                Each card shows the signed link that would be served to models. Use Open to verify or Remove to
                purge from Cloudflare.
              </AlertDescription>
            </AlertContent>
          </Alert>

          <div className="grid gap-6 sm:grid-cols-2 2xl:grid-cols-3">
            {items.map((image) => (
              <div
                key={image.assetId}
                className="flex flex-col overflow-hidden rounded-mosh-md bg-mosh-raised ring-1 ring-inset ring-mosh-raised-line"
              >
                <MediaTile
                  aspect="4/5"
                  radius="sm"
                  src={image.signedUrl}
                  alt={`Reference upload ${image.assetId}`}
                />

                <div className="flex flex-1 flex-col gap-2.5 p-4 text-[12px]">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-mosh-muted">
                      {image.originLabel}
                    </span>
                    <Badge variant="soft" size="sm">
                      {image.contentType.split('/')[1]?.toUpperCase() ?? 'FILE'}
                    </Badge>
                  </div>

                  {image.userId ? (
                    <div>
                      <p className="mosh-kicker text-[10px] text-mosh-faint">User</p>
                      <p className="truncate font-mono text-[12.5px] font-semibold text-mosh-fg">{image.userId}</p>
                    </div>
                  ) : null}

                  <div>
                    <p className="mosh-kicker text-[10px] text-mosh-faint">Reference context</p>
                    <p className="break-all font-mono text-[12px] text-mosh-fg">{image.contextId || 'Unknown'}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <p className="mosh-kicker text-[10px] text-mosh-faint">Uploaded</p>
                      <p className="text-[12px] font-semibold text-mosh-fg">{formatDateTime(image.uploadedAt)}</p>
                    </div>
                    <div>
                      <p className="mosh-kicker text-[10px] text-mosh-faint">Expires</p>
                      <p className="text-[12px] font-semibold text-mosh-fg">
                        {image.expiresAt > 0 ? formatDateTime(image.expiresAt) : '—'}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="mosh-kicker text-[10px] text-mosh-faint">Asset ID</p>
                    <p className="break-all font-mono text-[11px] text-mosh-muted">{image.assetId}</p>
                  </div>

                  <div className="mt-2 flex items-center gap-2">
                    <Button asChild variant="soft" size="sm" className="flex-1">
                      <a href={image.signedUrl} target="_blank" rel="noreferrer">
                        Open
                      </a>
                    </Button>

                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="danger" size="sm" className="flex-1">
                          <Trash2 />
                          Remove
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent icon={<Trash2 />}>
                        <AlertDialogTitle>Remove this reference image?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Purges it from Cloudflare right away. This can’t be undone.
                        </AlertDialogDescription>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onConfirm={() => handleDelete(image.assetId)}>
                            Remove image
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
