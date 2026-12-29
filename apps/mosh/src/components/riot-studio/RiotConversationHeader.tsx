'use client';
import { ListFilter, MoreVertical, Pencil, Trash2, User } from '@/components/mosh/icons';
import { Avatar } from '@/components/mosh/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/mosh/dropdown-menu';
import { IconButton } from '@/components/mosh/icon-button';
import { LazyMediaImage } from '@/components/studio/LazyMediaImage';
export function RiotConversationHeader({
  personaThumb,
  personaName,
  personaNameFull,
  showFilter,
  filterActive,
  onOpenFilter,
  canRename,
  canDelete,
  onRequestRename,
  onRequestDelete,
}: {
  personaThumb: string | null;
  personaName: string | null;
  personaNameFull?: string | null;
  showFilter: boolean;
  filterActive: boolean;
  onOpenFilter: () => void;
  canRename: boolean;
  canDelete: boolean;
  onRequestRename: () => void;
  onRequestDelete: () => void;
}) {
  return (
    <div className="relative shrink-0 border-b border-mosh-line px-3 py-2.5 sm:px-5 sm:py-3 lg:px-4 lg:py-2">
      <div className="mx-auto flex max-w-[1280px] items-center gap-3 sm:gap-4">
        <Avatar
          name={personaName ?? 'Pick an avatar'}
          size="md"
          className="size-11 shrink-0 bg-mosh-raised-2 lg:size-10"
          selected
          fallback={<User className="size-5 text-mosh-muted" />}
          image={
            personaThumb ? (
              <LazyMediaImage
                src={personaThumb}
                alt={personaName ?? 'avatar'}
                eager
                className="size-full object-cover"
              />
            ) : undefined
          }
        />
        <div className="min-w-0 flex-1">
          <p className="mosh-kicker text-[9.5px] leading-none text-mosh-faint">Thread</p>
          <h1
            className="mosh-display mt-1 truncate text-[22px] leading-[1] text-mosh-fg sm:text-[28px] lg:text-[24px]"
            title={personaNameFull && personaNameFull !== personaName ? personaNameFull : undefined}
          >
            {personaName ?? 'Pick an avatar'}
          </h1>
        </div>

        {(showFilter || canRename || canDelete) && (
          <div className="flex shrink-0 items-center gap-2">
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
                  <IconButton aria-label="Avatar actions" title="Avatar actions" size="md">
                    <MoreVertical />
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
          </div>
        )}
      </div>
    </div>
  );
}
