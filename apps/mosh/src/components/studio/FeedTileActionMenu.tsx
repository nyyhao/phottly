'use client';
import { useState } from 'react';
import {
  Braces,
  Download,
  FileText,
  MoreHorizontal,
  RefreshCw,
  Smiley,
  Star,
  Trash2,
  TriangleAlert,
} from '@/components/mosh/icons';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/mosh/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/mosh/dropdown-menu';
import { IconButton } from '@/components/mosh/icon-button';
import { Spinner } from '@/components/mosh/spinner';
import { getBrowserMediaDownloadUrl } from './studio.utils';
export function FeedTileActionMenu({
  url,
  isVideo,
  onUseAsBase,
  onUseInUgc,
  onRegen,
  isRegenerating,
  onDelete,
  isDeleting,
  onReport,
  onShowPrompt,
  onShowPayload,
}: {
  url: string;
  isVideo: boolean;
  onUseAsBase?: () => void;
  onUseInUgc?: () => void;
  onRegen?: () => void;
  isRegenerating?: boolean;
  onDelete?: () => void | Promise<void>;
  isDeleting?: boolean;
  onReport?: () => void;
  onShowPrompt?: () => void;
  onShowPayload?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const isBusy = Boolean(isDeleting || isRegenerating);
  const hasAdminItems = Boolean(onShowPrompt || onShowPayload);
  const hasDestructiveItems = Boolean(onDelete || onReport);
  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <IconButton aria-label="Asset actions" variant="overlay" size="sm">
            {!open && isBusy ? <Spinner size="sm" /> : <MoreHorizontal />}
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {!isVideo && onUseAsBase ? (
            <DropdownMenuItem icon={<Star />} onSelect={onUseAsBase}>
              Use as base
            </DropdownMenuItem>
          ) : null}
          {!isVideo && onUseInUgc ? (
            <DropdownMenuItem icon={<Smiley />} onSelect={onUseInUgc}>
              Use in UGC
            </DropdownMenuItem>
          ) : null}
          {!isVideo && onRegen ? (
            <DropdownMenuItem
              icon={isRegenerating ? <Spinner size="sm" /> : <RefreshCw />}
              disabled={isRegenerating}
              onSelect={onRegen}
            >
              Regenerate
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem asChild icon={<Download />}>
            <a href={getBrowserMediaDownloadUrl(url)} download={isVideo ? 'video.mp4' : 'image.png'}>
              Download
            </a>
          </DropdownMenuItem>

          {hasAdminItems ? (
            <>
              <DropdownMenuSeparator />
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
            </>
          ) : null}

          {hasDestructiveItems ? (
            <>
              <DropdownMenuSeparator />
              {onDelete ? (
                <DropdownMenuItem
                  variant="danger"
                  icon={isDeleting ? <Spinner size="sm" /> : <Trash2 />}
                  disabled={isDeleting}
                  onSelect={() => setConfirmingDelete(true)}
                >
                  Delete
                </DropdownMenuItem>
              ) : null}
              {onReport ? (
                <DropdownMenuItem variant="danger" icon={<TriangleAlert />} onSelect={onReport}>
                  Report
                </DropdownMenuItem>
              ) : null}
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {onDelete ? (
        <AlertDialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
          <AlertDialogContent>
            <AlertDialogTitle>Delete this file?</AlertDialogTitle>
            <AlertDialogDescription>
              It is removed from your library and storage. This can&apos;t be undone.
            </AlertDialogDescription>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep</AlertDialogCancel>
              <AlertDialogAction onConfirm={onDelete}>Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </>
  );
}
