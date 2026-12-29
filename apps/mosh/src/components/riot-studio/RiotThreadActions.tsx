'use client';
import { ListFilter, MoreHorizontal, Pencil, Trash2 } from '@/components/mosh/icons';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/mosh/dropdown-menu';
import { IconButton } from '@/components/mosh/icon-button';
export function RiotThreadActions({
  showFilter,
  filterActive,
  onOpenFilter,
  canRename,
  canDelete,
  onRequestRename,
  onRequestDelete,
}: {
  showFilter: boolean;
  filterActive: boolean;
  onOpenFilter: () => void;
  canRename: boolean;
  canDelete: boolean;
  onRequestRename: () => void;
  onRequestDelete: () => void;
}) {
  return (
    <>
      {showFilter && (
        <IconButton
          onClick={onOpenFilter}
          aria-label="Filter thread generations"
          aria-pressed={filterActive}
          title="Filter generations"
          size="md"
        >
          <ListFilter />
        </IconButton>
      )}
      {(canRename || canDelete) && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton aria-label="Avatar actions" size="md">
              <MoreHorizontal />
            </IconButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            {canRename && (
              <DropdownMenuItem icon={<Pencil />} onSelect={onRequestRename}>
                Rename avatar
              </DropdownMenuItem>
            )}
            {canDelete && (
              <DropdownMenuItem icon={<Trash2 />} variant="danger" onSelect={onRequestDelete}>
                Delete conversation
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  );
}
