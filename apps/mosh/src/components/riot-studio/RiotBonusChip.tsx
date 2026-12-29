'use client';
import { Check, Flame, Lock } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import { cn } from '@/lib/utils';
import { useDailyBonus } from '@/providers/DailyBonusContext';
export function RiotBonusChip({ layout = 'block' }: { layout?: 'block' | 'chip' | 'row' }) {
  const { status, openDailyBonus } = useDailyBonus();
  if (!status) return null;
  const claimed = status.claimedToday || !status.canClaimToday;
  const claimable = status.eligible && !claimed;
  const label = !status.eligible
    ? 'Daily bonus - Atelier perk'
    : claimable
      ? `Daily bonus ready - +${status.nextReward} credits`
      : `Daily bonus claimed - day ${status.currentStreak}`;
  const variant = claimable ? 'primary' : status.eligible ? 'soft' : 'outline';
  const lockedClasses = !status.eligible
    ? 'border-2 border-dashed border-mosh-line-strong bg-transparent text-mosh-faint shadow-none hover:bg-transparent hover:text-mosh-muted'
    : undefined;
  if (layout === 'row') {
    return (
      <Button
        variant={variant}
        onClick={openDailyBonus}
        aria-label={label}
        className={cn('w-full justify-between gap-2 pl-4 pr-3', lockedClasses)}
      >
        <span className="flex items-center gap-2">
          <Flame />
          Daily bonus
        </span>
        {!status.eligible ? (
          <Lock className="size-3.5" />
        ) : claimable ? (
          <span className="text-[14px] font-extrabold tabular-nums">+{status.nextReward}</span>
        ) : (
          <span className="flex items-center gap-1">
            <Check className="size-3.5" />
            Day {status.currentStreak}
          </span>
        )}
      </Button>
    );
  }
  if (layout === 'chip') {
    return (
      <Button
        variant={variant}
        onClick={openDailyBonus}
        aria-label={label}
        className={cn('gap-1.5 px-3.5', lockedClasses)}
      >
        {!status.eligible ? (
          <>
            <Flame />
            <Lock className="size-3" />
          </>
        ) : claimable ? (
          <>
            <Flame />
            <span className="text-[14px] font-extrabold leading-none tabular-nums">+{status.nextReward}</span>
          </>
        ) : (
          <>
            <Check />
            <span className="text-[13px] font-bold leading-none">Day {status.currentStreak}</span>
          </>
        )}
      </Button>
    );
  }
  return (
    <button
      type="button"
      onClick={openDailyBonus}
      aria-label={label}
      className={cn(
        'mosh-focus mosh-press mx-2 flex h-[56px] flex-col items-center justify-center gap-1 rounded-[18px]',
        claimable
          ? 'bg-mosh-primary text-mosh-primary-fg hover:bg-mosh-primary-hover'
          : status.eligible
            ? 'bg-mosh-fg/8 text-mosh-muted hover:bg-mosh-fg/14'
            : 'border-2 border-dashed border-mosh-line-strong bg-transparent text-mosh-faint hover:text-mosh-muted',
      )}
    >
      {!status.eligible ? (
        <>
          <span className="flex items-center gap-1">
            <Flame className="size-4" />
            <Lock className="size-3" />
          </span>
          <span className="text-[9.5px] font-extrabold uppercase tracking-[0.1em]">bonus</span>
        </>
      ) : claimable ? (
        <>
          <span className="flex items-center gap-1">
            <Flame className="size-4" />
            <span className="text-[16px] font-extrabold leading-none tabular-nums">+{status.nextReward}</span>
          </span>
          <span className="text-[9.5px] font-extrabold uppercase tracking-[0.1em]">claim</span>
        </>
      ) : (
        <>
          <span className="flex items-center gap-1">
            <Check className="size-3.5" />
            <span className="text-[14px] font-extrabold leading-none">Day {status.currentStreak}</span>
          </span>
          <span className="text-[9.5px] font-extrabold uppercase tracking-[0.1em]">claimed</span>
        </>
      )}
    </button>
  );
}
