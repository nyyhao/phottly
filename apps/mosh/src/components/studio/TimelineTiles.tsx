'use client';
import { useState } from 'react';
import { Braces, FileText, MoreHorizontal } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/mosh/dropdown-menu';
import { IconButton } from '@/components/mosh/icon-button';
import { MediaTile } from '@/components/mosh/media-tile';
import { cn } from '@/lib/utils';
import { TIMELINE_REFUND_SUB } from './studio-conversation-tab.constants';
import { CancelGenerationDialog } from './StudioConversationDialogs';
import { AdminTileStatusStrip, type AdminTileStatus } from './AdminGenerationTrace';
export function TimelineSkeletonTile({
  delayIndex,
  tone = 'generating',
  adminStatus,
}: {
  delayIndex: number;
  tone?: 'generating' | 'syncing';
  adminStatus?: AdminTileStatus | null;
}) {
  const syncing = tone === 'syncing';
  return (
    <div className="relative">
      <MediaTile
        status={syncing ? 'saving' : 'loading'}
        aspect="9/16"
        appear
        appearIndex={delayIndex}
        loadingLabel={syncing ? 'Saving…' : 'Generating…'}
      />
      {adminStatus ? <AdminTileStatusStrip status={adminStatus} /> : null}
    </div>
  );
}
export function MediaLoadingSkeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] bg-mosh-raised',
        className,
      )}
    >
      <span className="mosh-shimmer mosh-shimmer-calm absolute inset-0" />
    </span>
  );
}
export function TimelineFailedTile({
  head,
  onShowPrompt,
  onShowPayload,
  adminStatus,
}: {
  head: string;
  adminStatus?: AdminTileStatus | null;
  onShowPrompt?: () => void;
  onShowPayload?: () => void;
}) {
  const hasAdminMenu = Boolean(onShowPrompt || onShowPayload);
  return (
    <MediaTile
      status="failed"
      aspect="9/16"
      failedTitle={head}
      failedMessage={TIMELINE_REFUND_SUB}
      failedAction={adminStatus ? <AdminTileStatusStrip status={adminStatus} /> : undefined}
      topEnd={
        hasAdminMenu ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton aria-label="Debug actions" variant="overlay" size="sm">
                <MoreHorizontal />
              </IconButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>Admin only</DropdownMenuLabel>
              {onShowPrompt ? (
                <DropdownMenuItem icon={<FileText />} onSelect={onShowPrompt}>
                  Show prompt
                </DropdownMenuItem>
              ) : null}
              {onShowPayload ? (
                <DropdownMenuItem icon={<Braces />} onSelect={onShowPayload}>
                  Show payload
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : undefined
      }
    />
  );
}
export function TimelineCancelControl({
  isCancelling,
  onCancel,
}: {
  isCancelling: boolean;
  onCancel: () => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="col-span-full flex justify-start">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        disabled={isCancelling}
        loading={isCancelling}
        loadingText="Cancelling"
        className="hover:bg-mosh-danger hover:text-mosh-danger-fg"
      >
        Cancel generation
      </Button>
      <CancelGenerationDialog
        open={open}
        onClose={() => {
          if (isCancelling) return;
          setOpen(false);
        }}
        cancelling={isCancelling}
        onConfirm={async () => {
          await onCancel();
          setOpen(false);
        }}
      />
    </div>
  );
}
