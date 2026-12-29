'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Lock } from '@/components/mosh/icons';
import { FlameGlyph } from '@/components/dashboard/FlameGlyph';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { burst } from '@/components/mosh/burst';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/mosh/dialog';
import { Doodle } from '@/components/mosh/doodle';
import { Note } from '@/components/mosh/marks';
import { NumberTicker } from '@/components/mosh/number-ticker';
import { Stat, StatGroup } from '@/components/mosh/stat';
import { useAppUser } from '@/providers/AppUserContext';
import { useCreditPaywall } from '@/providers/CreditPaywallContext';
import { useDailyBonus } from '@/providers/DailyBonusContext';
import { cn } from '@/lib/utils';
const REWARD_LADDER = [25, 40, 50, 75, 100, 125, 150] as const;
function nextUtcMidnight(): number {
  const now = new Date();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
}
function formatCountdown(msLeft: number): string {
  const total = Math.max(0, Math.floor(msLeft / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}
function useUtcMidnightCountdown(active: boolean, onExpire: () => void) {
  const [label, setLabel] = useState(() => formatCountdown(nextUtcMidnight() - Date.now()));
  useEffect(() => {
    if (!active) return;
    const tick = () => {
      const msLeft = nextUtcMidnight() - Date.now();
      setLabel(formatCountdown(msLeft));
      if (msLeft <= 1000) onExpire();
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [active, onExpire]);
  return label;
}
export function DailyBonusModal() {
  const { credits } = useAppUser();
  const { openCreditPaywall } = useCreditPaywall();
  const { status, isOpen, isClaiming, justClaimedAmount, closeDailyBonus, claim, refresh } = useDailyBonus();
  const locked = status?.eligible === false;
  const claimed = Boolean(status && (status.claimedToday || !status.canClaimToday));
  const countdown = useUtcMidnightCountdown(isOpen && !locked && claimed, refresh);
  const activeDay = useMemo(() => {
    if (!status) return 1;
    if (claimed) return Math.min(Math.max(status.currentStreak, 1), REWARD_LADDER.length);
    const nextDay = status.nextReward === REWARD_LADDER[0] ? 1 : status.currentStreak + 1;
    return Math.min(Math.max(nextDay, 1), REWARD_LADDER.length);
  }, [status, claimed]);
  const heroNumber = useMemo(() => {
    if (!status) return 1;
    if (claimed) return Math.max(status.currentStreak, 1);
    return status.nextReward === REWARD_LADDER[0] ? 1 : status.currentStreak + 1;
  }, [status, claimed]);
  const claimedThrough = claimed ? activeDay : activeDay - 1;
  const trackPct = Math.min(100, Math.max(0, (claimedThrough / REWARD_LADDER.length) * 100));
  const flameRef = useRef<HTMLDivElement | null>(null);
  const wasClaimed = useRef(false);
  useEffect(() => {
    if (justClaimedAmount !== null && !wasClaimed.current && flameRef.current) {
      burst(flameRef.current, { count: 22, spread: 170 });
    }
    wasClaimed.current = justClaimedAmount !== null;
  }, [justClaimedAmount]);
  const handleUpgrade = () => {
    closeDailyBonus();
    openCreditPaywall({
      requiredCredits: 0,
      currentCredits: credits,
      initialPlanId: 'atelier-yearly',
    });
  };
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) closeDailyBonus();
      }}
    >
      <DialogContent size="sm" ground="paper">
        <DialogHeader kicker="Daily bonus" className="text-center">
          <div ref={flameRef} className="relative mx-auto mb-1 size-[88px] animate-mosh-pop-in">
            <FlameGlyph size={88} dim={locked} />
            {locked ? (
              <span className="absolute -bottom-1 -right-1 grid size-8 place-items-center rounded-full bg-mosh-ink text-mosh-white/80 ring-[3px] ring-mosh-bg">
                <Lock className="size-3.5" />
              </span>
            ) : null}
          </div>

          {locked ? (
            <>
              <DialogTitle>
                Daily bonus is an Atelier perk<span className="text-mosh-accent-text">.</span>
              </DialogTitle>
              <DialogDescription className="mx-auto text-center">
                Included with Atelier and Maison.
              </DialogDescription>
            </>
          ) : (
            <DialogTitle className="flex flex-col items-center gap-1">
              <NumberTicker
                value={heroNumber}
                display
                animateOnMount
                className="text-[72px] leading-[0.85] text-mosh-fg"
              />
              <Note rotate={-3} className="text-[22px]">
                day streak
              </Note>
            </DialogTitle>
          )}
        </DialogHeader>

        <DialogBody>
          <div className="relative mt-2">
            <div
              aria-hidden
              className="absolute left-[7%] right-[7%] top-[18px] h-[3px] -translate-y-1/2 rounded-full bg-mosh-line"
            />
            <div
              aria-hidden
              className="absolute left-[7%] top-[18px] h-[3px] -translate-y-1/2 rounded-full bg-mosh-pink transition-[width] duration-700 ease-mosh-out"
              style={{ width: `${trackPct * 0.86}%` }}
            />
            <div className="relative grid grid-cols-7">
              {REWARD_LADDER.map((reward, index) => {
                const day = index + 1;
                const isDone = day < activeDay || (day === activeDay && claimed);
                const isCurrent = day === activeDay && !claimed && !locked;
                return (
                  <div key={day} className="flex flex-col items-center gap-2">
                    {isDone ? (
                      <span className="grid size-9 place-items-center rounded-full bg-mosh-ink text-mosh-pink">
                        <Doodle kind="check" stroke={3.5} className="size-4" />
                      </span>
                    ) : (
                      <span
                        className={cn(
                          'grid size-9 place-items-center rounded-full text-[15px] font-extrabold',
                          isCurrent
                            ? 'bg-mosh-pink text-mosh-ink ring-4 ring-mosh-pink/25'
                            : 'bg-mosh-bg text-mosh-fg/35 ring-1 ring-inset ring-mosh-line-strong',
                        )}
                      >
                        {day}
                      </span>
                    )}
                    <span
                      className={cn(
                        'text-[10.5px] font-bold leading-none',
                        isCurrent
                          ? 'text-mosh-accent-text'
                          : isDone
                            ? 'text-mosh-faint line-through'
                            : 'text-mosh-faint',
                      )}
                    >
                      +{reward}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {locked ? (
            <Button size="lg" block onClick={handleUpgrade} className="mt-7">
              Unlock with Atelier
            </Button>
          ) : claimed ? (
            <div className="mt-7 flex flex-col items-center gap-3.5">
              {justClaimedAmount !== null ? (
                <Badge variant="pink" size="md">
                  <Check />
                  <span>+{justClaimedAmount} credits added</span>
                </Badge>
              ) : null}
              <div className="flex flex-col items-center gap-1.5">
                <span className="mosh-kicker text-mosh-faint">Next bonus in</span>
                <span className="mosh-display text-[34px] leading-none text-mosh-fg">{countdown}</span>
              </div>
            </div>
          ) : (
            <Button
              size="lg"
              block
              loading={isClaiming}
              loadingText="Claiming…"
              disabled={!status}
              onClick={() => void claim()}
              className="mt-7"
            >
              <FlameGlyph size={17} className="size-[17px]" />
              <span>Claim +{status?.nextReward ?? REWARD_LADDER[0]} credits</span>
            </Button>
          )}

          {!locked ? (
            <StatGroup columns={3} className="mt-6 border-t border-mosh-line pt-5 pb-1">
              <Stat
                size="sm"
                label="Streak"
                value={<NumberTicker value={status?.currentStreak ?? 0} display />}
                unit="d"
                className="items-center text-center"
              />
              <Stat
                size="sm"
                label="Longest"
                value={<NumberTicker value={status?.longestStreak ?? 0} display />}
                unit="d"
                className="items-center text-center"
              />
              <Stat
                size="sm"
                label="Earned"
                value={<NumberTicker value={status?.totalBonusCredits ?? 0} display />}
                className="items-center text-center"
              />
            </StatGroup>
          ) : null}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
