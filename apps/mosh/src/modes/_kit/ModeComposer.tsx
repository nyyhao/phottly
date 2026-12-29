'use client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/mosh/button';
import { NumberStepper } from '@/components/mosh/number-stepper';
import { formatCredits } from '@/components/dashboard/Sidebar.utils';
import { ComposerProvider } from '@/components/riot-studio/settings/RiotSettingsParts';
export function useSubmitShortcut(enabled: boolean, onSubmit: () => void) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key !== 'Enter') return;
      if (!enabled) return;
      event.preventDefault();
      onSubmit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled, onSubmit]);
}
export function ModeComposer({
  prompt,
  fields,
  count,
  creditCost,
  credits,
  blockedReason,
  generating,
  submitting,
  onGenerate,
}: {
  prompt?: ReactNode;
  fields: ReactNode;
  count?: {
    value: number;
    options: readonly number[];
    onChange: (next: number) => void;
  };
  creditCost: number;
  credits: number;
  blockedReason: string | null;
  generating: boolean;
  submitting: boolean;
  onGenerate: () => void;
}) {
  const [card, setCard] = useState<HTMLDivElement | null>(null);
  const cardRef = useCallback((node: HTMLDivElement | null) => setCard(node), []);
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);
  const footerRef = useCallback((node: HTMLDivElement | null) => setFooter(node), []);
  const [bar, setBar] = useState<HTMLElement | null>(null);
  const barRef = useCallback((node: HTMLElement | null) => setBar(node), []);
  useEffect(() => {
    if (!bar) return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty('--app-bottom-bar-h', `${Math.round(bar.offsetHeight)}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--app-bottom-bar-h');
    };
  }, [bar]);
  const remaining = credits - creditCost;
  const busy = generating || submitting;
  return (
    <section
      ref={barRef}
      aria-label="Generate"
      className="relative z-20 shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 lg:px-6 lg:pb-5 lg:pt-3"
    >
      <div
        ref={cardRef}
        className="relative mx-auto w-full max-w-[980px] rounded-[26px] bg-mosh-raised p-2.5 shadow-mosh-sheet ring-1 ring-inset ring-mosh-raised-line"
      >
        <ComposerProvider card={card} footer={footer}>
          {prompt}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))] [&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-1">
            {fields}
          </div>

          <div className="mt-2.5 flex items-center gap-2 border-t border-mosh-line pt-2.5 md:gap-2.5">
            <div
              ref={footerRef}
              className="flex shrink-0 items-center gap-2 empty:hidden max-md:[&_[role=spinbutton]]:min-w-[58px]"
            />
            {count ? (
              <NumberStepper
                aria-label="Photos"
                value={count.value}
                values={count.options}
                onValueChange={count.onChange}
                format={(n) => `${n} photo${n === 1 ? '' : 's'}`}
                className="shrink-0 max-md:[&_[role=spinbutton]]:min-w-[58px]"
              />
            ) : null}
            <p className="hidden min-w-0 flex-1 truncate px-1 text-[12px] font-semibold text-mosh-faint md:block">
              {blockedReason ??
                (remaining >= 0
                  ? `${formatCredits(remaining)} credits left after this run`
                  : `Needs ${formatCredits(creditCost - credits)} more credits`)}
            </p>
            <div className="flex min-w-0 flex-1 justify-end md:flex-none">
              <Button
                size="lg"
                onClick={onGenerate}
                disabled={busy || blockedReason !== null}
                loading={busy}
                loadingText="Generating…"
                tag={`${creditCost.toLocaleString()} cr`}
                title={
                  blockedReason ??
                  (remaining >= 0
                    ? `${formatCredits(remaining)} credits left after this run · ⌘ + Enter`
                    : 'Not enough credits for this run')
                }
                className="w-full justify-between pl-4 max-md:gap-2 max-md:tracking-[0.04em] max-md:[&_[data-slot=button-tag]]:px-2.5 md:w-auto md:justify-center md:pl-7"
              >
                Generate
              </Button>
            </div>
          </div>
        </ComposerProvider>
      </div>
    </section>
  );
}
