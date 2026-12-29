'use client';
import {
  createContext,
  useContext,
  useId,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, X } from '@/components/mosh/icons';
import { cn } from '@/lib/utils';
import { LazyMediaImage } from '@/components/studio/LazyMediaImage';
import { Alert, AlertActions, AlertDescription } from '@/components/mosh/alert';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { ChoiceCard, ChoiceCards } from '@/components/mosh/choice-cards';
import { FieldButton } from '@/components/mosh/field-button';
import { IconButton } from '@/components/mosh/icon-button';
import { NumberStepper } from '@/components/mosh/number-stepper';
import { Popover, PopoverAnchor, PopoverClose, PopoverContent, PopoverTrigger } from '@/components/mosh/popover';
import { Segmented } from '@/components/mosh/segmented';
type SettingsLayout = 'stack' | 'chips' | 'sheet';
const SettingsLayoutContext = createContext<SettingsLayout>('stack');
export function SettingsLayoutProvider({ layout, children }: { layout: SettingsLayout; children: ReactNode }) {
  return <SettingsLayoutContext.Provider value={layout}>{children}</SettingsLayoutContext.Provider>;
}
export function useSettingsLayout() {
  return useContext(SettingsLayoutContext);
}
type ComposerState = {
  card: HTMLElement | null;
  footer: HTMLElement | null;
  openId: string | null;
  setOpenId: (id: string | null) => void;
};
const ComposerContext = createContext<ComposerState>({
  card: null,
  footer: null,
  openId: null,
  setOpenId: () => {},
});
export function ComposerProvider({
  card,
  footer = null,
  children,
}: {
  card: HTMLElement | null;
  footer?: HTMLElement | null;
  children: ReactNode;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <ComposerContext.Provider value={{ card, footer, openId, setOpenId }}>{children}</ComposerContext.Provider>
  );
}
function useComposer() {
  return useContext(ComposerContext);
}
export function ComposerChip({
  title,
  summary,
  meta,
  thumb,
  icon,
  tone = 'set',
  size = 'wide',
  children,
}: {
  title: string;
  summary?: ReactNode;
  meta?: ReactNode;
  thumb?: string | null;
  icon?: ReactNode;
  tone?: 'set' | 'empty';
  size?: 'wide' | 'narrow';
  children: ReactNode;
}) {
  const id = useId();
  const { card, openId, setOpenId } = useComposer();
  const open = openId === id;
  const cardRef = { current: card };
  const onContentClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('[role="radio"], [role="option"], [data-composer-choice]')) {
      window.setTimeout(() => setOpenId(null), 140);
    }
  };
  return (
    <Popover open={open} onOpenChange={(next) => setOpenId(next ? id : null)}>
      {size === 'wide' ? <PopoverAnchor virtualRef={cardRef} /> : null}
      <PopoverTrigger asChild>
        <FieldButton
          caption={title}
          value={summary ?? title}
          meta={meta}
          thumb={thumb ? <img src={thumb} alt="" /> : icon}
          empty={tone === 'empty'}
          aria-label={`${title}: ${typeof summary === 'string' ? summary : title}`}
        />
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={12}
        data-lenis-prevent
        onClick={onContentClick}
        className={cn(
          'p-0',
          size === 'narrow'
            ? 'w-[min(340px,calc(100vw-32px))] min-w-(--radix-popper-anchor-width)'
            : 'w-(--radix-popper-anchor-width)',
        )}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-[22px] bg-mosh-bg/95 px-4 pb-2 pt-3.5 backdrop-blur">
          <p className="mosh-kicker text-mosh-faint">{title}</p>
          <PopoverClose asChild>
            <IconButton aria-label={`Close ${title}`} variant="ghost" size="xs">
              <X />
            </IconButton>
          </PopoverClose>
        </div>
        <div className="px-4 pb-4">
          <SettingsLayoutProvider layout="sheet">{children}</SettingsLayoutProvider>
        </div>
      </PopoverContent>
    </Popover>
  );
}
export function RiotSection({
  title,
  hint,
  children,
  className,
  summary,
  thumb,
  icon,
  tone,
  size,
}: {
  title: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
  summary?: ReactNode;
  thumb?: string | null;
  icon?: ReactNode;
  tone?: 'set' | 'empty';
  size?: 'wide' | 'narrow';
}) {
  const layout = useSettingsLayout();
  if (layout === 'chips') {
    return (
      <ComposerChip title={title} summary={summary} thumb={thumb} icon={icon} tone={tone} size={size}>
        {children}
      </ComposerChip>
    );
  }
  if (layout === 'sheet') {
    return (
      <div className={className}>
        {hint ? <p className="mb-3 text-[12px] font-semibold text-mosh-faint">{hint}</p> : null}
        {children}
      </div>
    );
  }
  return (
    <section className={cn('border-t border-mosh-line pt-5 first:border-t-0 first:pt-0', className)}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="mosh-kicker text-mosh-faint">{title}</h3>
        {hint ? <span className="text-[11px] font-semibold text-mosh-faint">{hint}</span> : null}
      </div>
      {children}
    </section>
  );
}
type RiotSegmentOption<T extends string> = {
  value: T;
  label: string;
  sub?: string;
  sublabel?: string;
};
export function RiotSegmented<T extends string>({
  label,
  options,
  value,
  onChange,
  hint,
  ariaLabel,
  dense = false,
}: {
  label?: string;
  options: ReadonlyArray<RiotSegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  hint?: ReactNode;
  ariaLabel?: string;
  dense?: boolean;
}) {
  const layout = useSettingsLayout();
  const active = options.find((o) => o.value === value);
  if (layout === 'sheet' && !dense) {
    return <RiotChoiceList options={options} value={value} onChange={onChange} ariaLabel={ariaLabel ?? label} />;
  }
  return (
    <div>
      {(label || hint) && layout !== 'sheet' && (
        <div className="mb-2.5 flex items-baseline justify-between gap-2">
          {label ? <span className="mosh-kicker text-mosh-faint">{label}</span> : <span />}
          {hint ? <span className="text-[11px] font-semibold text-mosh-faint">{hint}</span> : null}
        </div>
      )}
      <Segmented
        aria-label={ariaLabel ?? label}
        variant={dense ? 'pill' : 'block'}
        size="md"
        value={value}
        onValueChange={onChange}
        options={options.map((option) => ({ value: option.value, label: option.label, sub: option.sub }))}
      />
      {active?.sublabel && layout !== 'sheet' ? (
        <p className="mt-2.5 text-[12.5px] leading-snug text-mosh-faint">{active.sublabel}</p>
      ) : null}
    </div>
  );
}
export function RiotChoiceList<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: ReadonlyArray<RiotSegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
}) {
  return (
    <ChoiceCards aria-label={ariaLabel} value={value} onValueChange={(next) => onChange(next as T)}>
      {options.map((option) => (
        <ChoiceCard
          key={option.value}
          value={option.value}
          title={option.label}
          meta={option.sub}
          description={option.sublabel}
        />
      ))}
    </ChoiceCards>
  );
}
export function RiotStepper<T extends string>({
  options,
  value,
  onChange,
  format,
  ariaLabel,
}: {
  options: ReadonlyArray<{
    value: T;
    label: string;
  }>;
  value: T;
  onChange: (value: T) => void;
  format: (label: string) => string;
  ariaLabel: string;
}) {
  const layout = useSettingsLayout();
  const { footer } = useComposer();
  const byNumber = (n: number) => options.find((o) => Number(o.value) === n);
  const control = (
    <NumberStepper
      aria-label={ariaLabel}
      value={Number(value)}
      onValueChange={(next) => {
        const picked = byNumber(next);
        if (picked) onChange(picked.value);
      }}
      values={options.map((o) => Number(o.value))}
      format={(n) => format(byNumber(n)?.label ?? String(n))}
      formatValueText={(n) => format(byNumber(n)?.label ?? String(n))}
    />
  );
  if (layout === 'chips') {
    return footer ? createPortal(control, footer) : null;
  }
  return control;
}
export function RiotCastCard({
  label,
  hint,
  thumbUrl,
  icon,
  onClick,
  onClearHint,
}: {
  label: string;
  hint?: string | null;
  thumbUrl?: string | null;
  icon: ReactNode;
  onClick?: () => void;
  onClearHint?: () => void;
}) {
  const layout = useSettingsLayout();
  if (layout === 'chips') {
    const clearable = Boolean(hint && onClearHint);
    return (
      <div className="relative min-w-0">
        <FieldButton
          caption={hint ? 'Face · base' : 'Face'}
          value={label}
          thumb={thumbUrl ? <img src={thumbUrl} alt="" /> : icon}
          chevron={Boolean(onClick) && !clearable}
          disabled={!onClick}
          onClick={onClick}
          title={hint ?? undefined}
          aria-label={onClick ? `Face: ${label}. Change` : `Face: ${label}`}
          className={cn(clearable && 'pr-11', !onClick && 'disabled:opacity-100')}
        />
        {clearable ? (
          <IconButton
            aria-label="Clear base reference"
            title={hint ?? undefined}
            variant="ghost"
            size="sm"
            onClick={onClearHint}
            className="absolute right-2 top-1/2 -translate-y-1/2 hover:bg-mosh-danger hover:text-mosh-danger-fg"
          >
            <X />
          </IconButton>
        ) : null}
      </div>
    );
  }
  return (
    <div className="flex w-full items-center gap-1 rounded-[18px] bg-mosh-raised p-2 ring-1 ring-inset ring-mosh-raised-line">
      <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        className={cn(
          'mosh-focus group flex min-w-0 flex-1 items-center gap-3 rounded-[14px] p-1 pr-2 text-left transition-colors',
          onClick && 'mosh-press cursor-pointer hover:bg-mosh-fg/6',
        )}
      >
        <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[13px] bg-mosh-fg/8 text-mosh-muted [&_svg]:size-5">
          {thumbUrl ? (
            <LazyMediaImage src={thumbUrl} alt="" rootMargin="240px" className="h-full w-full object-cover" />
          ) : (
            icon
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-extrabold leading-tight text-mosh-fg">{label}</span>
          {hint ? (
            <span className="mt-0.5 block truncate text-[11.5px] font-semibold text-mosh-accent-text">{hint}</span>
          ) : null}
        </span>
        {onClick ? (
          <Badge
            variant="outline"
            size="sm"
            className="shrink-0 transition-colors group-hover:bg-mosh-fg group-hover:text-mosh-bg group-hover:ring-mosh-fg"
          >
            Change
          </Badge>
        ) : null}
      </button>
      {hint && onClearHint ? (
        <IconButton
          aria-label="Clear base reference"
          title={hint}
          variant="ghost"
          size="sm"
          onClick={onClearHint}
          className="shrink-0 hover:bg-mosh-danger hover:text-mosh-danger-fg"
        >
          <X />
        </IconButton>
      ) : null}
    </div>
  );
}
export function RiotFrameBlock({
  url,
  alt,
  onClear,
  clearLabel,
  note,
  emptyTitle,
  emptyCopy,
  emptyIcon,
  onPick,
  pickLabel,
  busy = false,
}: {
  url: string | null;
  alt: string;
  onClear: () => void;
  clearLabel: string;
  note?: string;
  emptyTitle: string;
  emptyCopy: string;
  emptyIcon: ReactNode;
  onPick?: () => void;
  pickLabel?: string;
  busy?: boolean;
}) {
  const sheet = useSettingsLayout() === 'sheet';
  if (url) {
    if (sheet) {
      return (
        <div className="flex items-center gap-3 rounded-[18px] bg-mosh-raised p-2 pr-3 ring-1 ring-inset ring-mosh-raised-line">
          <img src={url} alt={alt} className="h-[120px] w-[90px] shrink-0 rounded-[13px] object-cover" />
          <p className="min-w-0 flex-1 text-[13px] leading-snug text-mosh-muted">{note ?? alt}</p>
          <Button
            size="xs"
            variant="soft"
            onClick={onClear}
            aria-label={clearLabel}
            className="shrink-0 hover:bg-mosh-danger hover:text-mosh-danger-fg"
          >
            <X />
            Clear
          </Button>
        </div>
      );
    }
    return (
      <div className="overflow-hidden rounded-[18px] bg-mosh-raised ring-1 ring-inset ring-mosh-raised-line">
        <div className="relative">
          <img src={url} alt={alt} className="h-52 w-full object-cover" />
          <IconButton
            aria-label={clearLabel}
            variant="overlay"
            size="md"
            onClick={onClear}
            className="absolute right-2.5 top-2.5 hover:bg-mosh-danger hover:text-mosh-danger-fg"
          >
            <X />
          </IconButton>
        </div>
        {note ? <p className="px-3.5 py-3 text-[12px] leading-snug text-mosh-muted">{note}</p> : null}
      </div>
    );
  }
  const inner = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mosh-accent-soft text-mosh-accent-text">
        {emptyIcon}
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-extrabold leading-tight text-mosh-fg">
          {busy ? 'Uploading…' : emptyTitle}
        </span>
        <span className="mt-1 block text-[13px] leading-snug text-mosh-muted">{emptyCopy}</span>
        {onPick && pickLabel ? (
          <span className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-full bg-mosh-primary px-3.5 text-[11px] font-extrabold uppercase tracking-[0.06em] text-mosh-primary-fg">
            {pickLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        ) : null}
      </span>
    </>
  );
  if (onPick) {
    return (
      <button
        type="button"
        disabled={busy}
        onClick={onPick}
        className="mosh-focus mosh-press flex w-full items-start gap-3 rounded-[18px] border-2 border-dashed border-mosh-line-strong p-4 text-left transition-colors hover:border-mosh-pink/60 hover:bg-mosh-pink/5 disabled:opacity-60"
      >
        {inner}
      </button>
    );
  }
  return (
    <div className="flex w-full items-start gap-3 rounded-[18px] border-2 border-dashed border-mosh-line p-4 text-left">
      {inner}
    </div>
  );
}
export function RiotUpsell({ text, cta, onClick }: { text: string; cta: string; onClick: () => void }) {
  return (
    <Alert variant="promo" className="mb-3">
      <AlertDescription className="min-w-0 flex-1">{text}</AlertDescription>
      <AlertActions>
        <Button size="sm" onClick={onClick} data-composer-choice>
          {cta}
        </Button>
      </AlertActions>
    </Alert>
  );
}
