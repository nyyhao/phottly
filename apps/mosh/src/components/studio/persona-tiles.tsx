'use client';
import { type ReactNode } from 'react';
import { Camera, Check, MoreHorizontal, Plus } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/mosh/dropdown-menu';
import { IconButton } from '@/components/mosh/icon-button';
import { Spinner } from '@/components/mosh/spinner';
import { cn } from '@/lib/utils';
import { PERSONA_TILE_THUMB_WIDTH, type PersonaAngleSlot } from './persona-references';
import { LazyMediaImage } from './LazyMediaImage';
export const ANGLE_LABEL: Record<PersonaAngleSlot, string> = {
  front: 'Front',
  left: 'Left',
  right: 'Right',
};
export type PersonaTileMenuItem = {
  key: string;
  label: string;
  icon: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
};
function TileMenu({ label, items }: { label: string; items: PersonaTileMenuItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="absolute right-1.5 top-1.5 z-20 opacity-100 sm:opacity-0 sm:group-hover/tile:opacity-100 sm:group-focus-within/tile:opacity-100 sm:has-data-[state=open]:opacity-100">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton aria-label={label} variant="overlay" size="xs">
            <MoreHorizontal />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent ground="paper" align="end">
          {items.map((item) => (
            <DropdownMenuItem
              key={item.key}
              icon={item.icon}
              disabled={item.disabled}
              variant={item.danger ? 'danger' : 'default'}
              onSelect={item.onSelect}
            >
              {item.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
function TileConfirm({
  question,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  question: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 rounded-mosh-md bg-mosh-ink/86 p-2 text-center backdrop-blur-[3px]">
      <p className="text-[11.5px] leading-tight text-white">{question}</p>
      <div className="flex w-full flex-col gap-1">
        <Button
          size="xs"
          variant="danger"
          onClick={(event) => {
            event.stopPropagation();
            onConfirm();
          }}
        >
          {confirmLabel}
        </Button>
        <Button
          size="xs"
          variant="ghost"
          className="text-white hover:bg-white/10"
          onClick={(event) => {
            event.stopPropagation();
            onCancel();
          }}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
function TileFrame({
  children,
  selected,
  className,
}: {
  children: ReactNode;
  selected?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'group/tile relative aspect-[4/5] w-full overflow-hidden rounded-mosh-md bg-mosh-raised ring-1 ring-inset',
        selected ? 'ring-2 ring-mosh-primary' : 'ring-mosh-raised-line',
        className,
      )}
    >
      {children}
    </div>
  );
}
export function PersonaPhotoTile({
  url,
  alt,
  selected = false,
  busy = false,
  eager = false,
  onSelect,
  menuItems = [],
  menuLabel = 'Photo options',
  confirm,
  badge,
}: {
  url: string;
  alt: string;
  selected?: boolean;
  busy?: boolean;
  eager?: boolean;
  onSelect?: () => void;
  menuItems?: PersonaTileMenuItem[];
  menuLabel?: string;
  confirm?: {
    question: string;
    confirmLabel: string;
    onConfirm: () => void;
    onCancel: () => void;
  };
  badge?: string;
}) {
  const Frame = onSelect ? 'button' : 'span';
  return (
    <TileFrame selected={selected}>
      <Frame
        {...(onSelect ? { type: 'button' as const, onClick: onSelect, 'aria-pressed': selected } : {})}
        aria-label={onSelect ? alt : undefined}
        className={cn(
          'mosh-focus-inset block h-full w-full',
          onSelect && 'cursor-pointer',
          busy && 'pointer-events-none opacity-50',
        )}
      >
        <LazyMediaImage
          src={url}
          alt={alt}
          thumb
          thumbWidth={PERSONA_TILE_THUMB_WIDTH}
          eager={eager}
          rootMargin="240px"
          className="h-full w-full object-cover"
        />
      </Frame>

      {busy && (
        <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <Spinner className="text-mosh-fg" />
        </span>
      )}

      {selected && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-center gap-1.5 bg-gradient-to-t from-mosh-ink/82 to-transparent px-2 py-1.5"
        >
          <span className="grid size-4 shrink-0 place-items-center rounded-full bg-mosh-primary text-mosh-primary-fg">
            <Check className="size-2.5" />
          </span>
          <span className="text-[11px] font-medium text-white">Starting</span>
        </span>
      )}

      {!selected && badge && (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-1.5 left-1.5 z-10 rounded px-1.5 py-0.5 text-[10.5px] leading-none text-white/92"
          style={{ backgroundColor: 'rgba(8,8,10,0.7)' }}
        >
          {badge}
        </span>
      )}

      <TileMenu label={menuLabel} items={menuItems} />

      {confirm && (
        <TileConfirm
          question={confirm.question}
          confirmLabel={confirm.confirmLabel}
          onConfirm={confirm.onConfirm}
          onCancel={confirm.onCancel}
        />
      )}
    </TileFrame>
  );
}
export function PersonaAddTile({
  label,
  title,
  hint,
  onClick,
  disabled = false,
  busy = false,
  variant = 'plus',
}: {
  label: string;
  title: string;
  hint?: string;
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
  variant?: 'plus' | 'camera';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      aria-label={label}
      aria-busy={busy}
      className={cn(
        'mosh-focus flex aspect-[4/5] w-full flex-col items-center justify-center gap-1.5 rounded-mosh-md px-2 text-center transition-colors hover:bg-mosh-fg/6 disabled:cursor-not-allowed',
        busy
          ? 'bg-mosh-accent-soft text-mosh-fg ring-1 ring-inset ring-mosh-primary'
          : 'text-mosh-muted ring-1 ring-inset ring-mosh-line-strong',
        disabled && !busy && 'opacity-50',
      )}
      style={{ borderStyle: busy ? undefined : 'dashed' }}
    >
      {busy ? (
        <Spinner />
      ) : (
        <>
          {variant === 'camera' ? <Camera className="size-5" /> : <Plus className="size-5" />}
          <span className="text-[12px] leading-tight text-mosh-fg">{title}</span>
          {hint && <span className="text-[10.5px] leading-tight text-mosh-faint">{hint}</span>}
        </>
      )}
    </button>
  );
}
export function PersonaSectionHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-col items-start gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
      <div className="min-w-0">
        <h3 className="mosh-display text-[20px] leading-[0.95] text-mosh-fg sm:text-[22px]">{title}</h3>
        {subtitle && <p className="mt-1 text-[12.5px] leading-snug text-mosh-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
export function PersonaAngleLabel({ slot, filled }: { slot: PersonaAngleSlot; filled: boolean }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <span className="text-[12.5px] text-mosh-fg">{ANGLE_LABEL[slot]}</span>
      {filled && <span className="text-[11px] text-mosh-muted">Added</span>}
    </div>
  );
}
