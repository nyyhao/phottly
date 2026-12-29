'use client';
import type { ReactNode } from 'react';
import { MoreHorizontal, Plus, Search, User, X } from '@/components/mosh/icons';
import { Avatar } from '@/components/mosh/avatar';
import { IconButton } from '@/components/mosh/icon-button';
import { cn } from '@/lib/utils';
import { LazyMediaImage } from '@/components/studio/LazyMediaImage';
import { getCastMemberDisplayName } from '@/components/studio/studio.utils';
import type { StudioAsset } from '@/components/studio/studio.types';
export function RiotPersonaRail({
  personas,
  generatingPersonaIds,
  searchOpen,
  searchQuery,
  onSearchToggle,
  onSearchChange,
  selectedPersonaId,
  onSelect,
  onManage,
  onAdd,
  trailing,
  desktop = false,
}: {
  personas: StudioAsset[];
  generatingPersonaIds: Set<string>;
  searchOpen: boolean;
  searchQuery: string;
  onSearchToggle: () => void;
  onSearchChange: (value: string) => void;
  selectedPersonaId: string | null;
  onSelect: (id: string) => void;
  onManage: (id: string) => void;
  onAdd: () => void;
  trailing?: ReactNode;
  desktop?: boolean;
}) {
  const generationLabel = (name: string | null | undefined) =>
    `${name?.trim() || 'Avatar'} - generation in progress`;
  return (
    <div
      className={cn(
        'relative z-[5] shrink-0 border-b border-mosh-line',
        desktop ? 'px-6 pb-3 pt-4' : 'px-3 pb-2.5 pt-3 sm:px-5 md:px-8',
      )}
    >
      <div className={cn('flex items-start', desktop ? 'gap-4' : 'gap-3')}>
        <button
          type="button"
          onClick={onAdd}
          aria-label="Start a new conversation"
          title="Start a new conversation"
          className="mosh-focus mosh-press group mt-1 flex w-[64px] shrink-0 flex-col items-center gap-1.5"
        >
          <span className="flex size-14 items-center justify-center rounded-full bg-mosh-primary text-mosh-primary-fg transition-colors group-hover:bg-mosh-primary-hover">
            <Plus className="h-6 w-6" />
          </span>
          <span className="text-[10.5px] font-extrabold text-mosh-pink-hi">New</span>
        </button>

        <div className="mosh-scroll relative min-w-0 flex-1 overflow-x-auto">
          <div className="flex items-start gap-3 px-1.5 py-1.5 pr-3">
            {personas.length === 0 ? (
              <p className="self-center px-1 py-4 text-[12.5px] font-semibold text-mosh-faint">
                {searchQuery.trim() ? 'No one by that name.' : 'Your faces show up here.'}
              </p>
            ) : (
              personas.map((persona) => {
                const name = getCastMemberDisplayName(persona, 'avatar');
                const isActive = Boolean(selectedPersonaId) && persona.id === selectedPersonaId;
                const isGenerating = generatingPersonaIds.has(persona.id);
                return (
                  <button
                    key={persona.id}
                    type="button"
                    onClick={() => (isActive ? onManage(persona.id) : onSelect(persona.id))}
                    title={name}
                    aria-label={isGenerating ? generationLabel(name) : name}
                    aria-pressed={isActive}
                    className="mosh-focus mosh-press group relative flex w-[64px] shrink-0 flex-col items-center gap-1.5"
                  >
                    <Avatar
                      name={name}
                      size="lg"
                      className={cn(
                        'bg-mosh-raised-2',
                        !isGenerating && !isActive && 'ring-1 ring-mosh-line group-hover:ring-mosh-line-strong',
                      )}
                      generating={isGenerating}
                      selected={isActive && !isGenerating}
                      fallback={<User className="size-6 text-mosh-muted" />}
                      image={
                        persona.url ? (
                          <LazyMediaImage
                            src={persona.url}
                            alt={name}
                            expiresAt={persona.expiresAt}
                            eager={isActive}
                            thumb
                            rootMargin="220px"
                            className={cn(
                              'size-full object-cover transition-[filter] duration-300',
                              isGenerating && 'brightness-[0.55]',
                            )}
                          />
                        ) : undefined
                      }
                    />
                    <span
                      className={cn(
                        'w-full truncate text-center text-[10.5px] font-bold',
                        isGenerating || isActive ? 'text-mosh-pink-hi' : 'text-mosh-muted',
                      )}
                    >
                      {name}
                    </span>

                    {!isGenerating && (
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label={`Manage ${name}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onManage(persona.id);
                        }}
                        onKeyDown={(event) => {
                          if (event.key !== 'Enter' && event.key !== ' ') return;
                          event.preventDefault();
                          event.stopPropagation();
                          onManage(persona.id);
                        }}
                        className={cn(
                          'mosh-focus absolute right-0 top-[38px] flex h-5 w-5 items-center justify-center rounded-full bg-mosh-secondary text-mosh-secondary-fg shadow-mosh-pop transition-opacity',
                          'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100',
                          'after:absolute after:-inset-2 after:content-[""] sm:after:hidden',
                        )}
                      >
                        <MoreHorizontal className="h-3 w-3" />
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-start gap-2 pt-1">
          {searchOpen ? (
            <div
              data-ground="white"
              className="mosh-ground flex h-12 items-center gap-2 rounded-full pl-3.5 pr-1.5"
            >
              <Search className="size-4 shrink-0 text-mosh-faint" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="Search your cast"
                className="h-10 w-32 bg-transparent text-[15px] font-medium text-mosh-fg placeholder:text-mosh-faint focus:outline-none sm:w-44"
              />
              <IconButton
                onClick={onSearchToggle}
                aria-label="Close search"
                variant="ghost"
                size="sm"
                className="hover:bg-mosh-blush hover:text-mosh-ink"
              >
                <X />
              </IconButton>
            </div>
          ) : (
            <IconButton onClick={onSearchToggle} aria-label="Search avatars" size="lg">
              <Search />
            </IconButton>
          )}
          {trailing}
        </div>
      </div>
    </div>
  );
}
