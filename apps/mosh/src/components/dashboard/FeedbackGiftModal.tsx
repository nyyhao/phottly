'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Gift, Star } from '@/components/mosh/icons';
import { Alert, AlertDescription } from '@/components/mosh/alert';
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
import { Field } from '@/components/mosh/field';
import { Note } from '@/components/mosh/marks';
import { NumberTicker } from '@/components/mosh/number-ticker';
import { Textarea } from '@/components/mosh/textarea';
import { useFeedbackGift } from '@/providers/FeedbackGiftContext';
import { FEEDBACK_GIFT_MIN_MESSAGE, FEEDBACK_GIFT_MAX_MESSAGE } from './feedback-gift';
import { cn } from '@/lib/utils';
const RATING_LABELS: Record<number, string> = {
  1: 'Rough',
  2: 'Meh',
  3: 'Decent',
  4: 'Good',
  5: 'Love it',
};
function RatingRow({ value, onChange }: { value: number; onChange: (next: number) => void }) {
  const [hovered, setHovered] = useState(0);
  const active = hovered || value;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex items-center gap-1.5" onMouseLeave={() => setHovered(0)}>
        {[1, 2, 3, 4, 5].map((score) => {
          const lit = score <= active;
          return (
            <button
              key={score}
              type="button"
              onMouseEnter={() => setHovered(score)}
              onClick={() => onChange(score)}
              className={cn(
                'mosh-focus mosh-press grid size-10 place-items-center rounded-full transition-colors',
                lit ? 'bg-mosh-accent-soft' : 'bg-transparent',
              )}
              aria-label={`${score} out of 5`}
              aria-pressed={value === score}
            >
              <Star
                className={cn('size-5', lit ? 'text-mosh-pink' : 'text-mosh-fg/20')}
                fill={lit ? 'currentColor' : 'none'}
              />
            </button>
          );
        })}
      </div>
      <span className={cn('mosh-kicker text-[10px]', active ? 'text-mosh-accent-text' : 'text-mosh-faint')}>
        {active ? RATING_LABELS[active] : 'Tap to rate'}
      </span>
    </div>
  );
}
function GiftForm() {
  const { isSubmitting, error, rewardCredits, submit } = useFeedbackGift();
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [improvement, setImprovement] = useState('');
  const remaining = FEEDBACK_GIFT_MIN_MESSAGE - message.trim().length;
  const canSubmit = rating > 0 && remaining <= 0 && !isSubmitting;
  return (
    <div className="flex flex-col gap-5">
      <RatingRow value={rating} onChange={setRating} />

      <Field
        label="What stands out — good or bad"
        aside={remaining > 0 ? `${remaining} more needed` : `${message.trim().length} characters`}
      >
        <Textarea
          value={message}
          onChange={(event) => setMessage(event.target.value.slice(0, FEEDBACK_GIFT_MAX_MESSAGE))}
          minRows={3}
          maxRows={6}
          showCount={false}
          placeholder="What worked well and what could be better?"
        />
      </Field>

      <Field label="One thing we should build next" optional>
        <Textarea
          value={improvement}
          onChange={(event) => setImprovement(event.target.value.slice(0, FEEDBACK_GIFT_MAX_MESSAGE))}
          minRows={2}
          maxRows={4}
          showCount={false}
          placeholder="Optional"
        />
      </Field>

      {error ? (
        <Alert variant="danger">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <Button
        size="lg"
        block
        loading={isSubmitting}
        disabled={!canSubmit}
        onClick={() =>
          void submit({
            rating,
            message: message.trim(),
            improvement: improvement.trim() || undefined,
          })
        }
      >
        <Gift />
        <span>Send and claim +{rewardCredits}</span>
      </Button>

      <p className="text-center text-[11.5px] leading-relaxed text-mosh-faint">
        Goes straight to the founder. One claim per account.
      </p>
    </div>
  );
}
function ClaimedBody({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <p className="max-w-[300px] text-[13.5px] leading-relaxed text-mosh-muted">
        Thank you. This goes straight to the person building Phottly.
      </p>
      <Button size="lg" block onClick={onClose}>
        Back to creating
      </Button>
    </div>
  );
}
export function FeedbackGiftModal() {
  const { isOpen, justClaimedAmount, closeFeedbackGift, canReset, status, rewardCredits } = useFeedbackGift();
  const claimed = justClaimedAmount !== null;
  const alreadyClaimed = !claimed && Boolean(canReset && status?.claimed);
  const heroRef = useRef<HTMLDivElement | null>(null);
  const wasClaimed = useRef(false);
  useEffect(() => {
    if (claimed && !wasClaimed.current && heroRef.current) {
      burst(heroRef.current, { count: 20, spread: 160 });
    }
    wasClaimed.current = claimed;
  }, [claimed]);
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) closeFeedbackGift();
      }}
    >
      <DialogContent size="sm" aria-label="Feedback gift">
        <DialogHeader kicker="Feedback gift" className="text-center">
          <div ref={heroRef} className="mx-auto mb-1 grid place-items-center">
            <div className="grid size-[76px] -rotate-6 place-items-center rounded-full bg-mosh-pink text-mosh-ink animate-mosh-pop-in">
              {claimed ? <Check className="size-9" /> : <Gift className="size-9" />}
            </div>
          </div>

          {claimed ? (
            <DialogTitle className="flex flex-col items-center gap-1">
              <NumberTicker
                value={justClaimedAmount ?? 0}
                display
                animateOnMount
                prefix="+"
                className="text-[56px] leading-none text-mosh-fg"
              />
              <Note rotate={-3} className="text-[20px]">
                credits added
              </Note>
            </DialogTitle>
          ) : alreadyClaimed ? (
            <DialogTitle>You’ve already sent your feedback.</DialogTitle>
          ) : (
            <DialogTitle>{rewardCredits} credits, on us</DialogTitle>
          )}

          {!claimed && !alreadyClaimed ? (
            <DialogDescription className="mx-auto text-center">
              One answer, one time. Credits land instantly.
            </DialogDescription>
          ) : null}
        </DialogHeader>

        <DialogBody className="pb-6">
          {claimed ? (
            <ClaimedBody onClose={closeFeedbackGift} />
          ) : alreadyClaimed ? (
            <p className="text-center text-[13px] leading-relaxed text-mosh-muted">
              The gift is one per account. Reset below to run the real submit again.
            </p>
          ) : (
            <GiftForm />
          )}

          <AdminResetRow />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
function AdminResetRow() {
  const { canReset, isResetting, resetFeedbackGift } = useFeedbackGift();
  if (!canReset) return null;
  return (
    <div className="mt-5 flex items-center gap-3 border-t border-mosh-line pt-4">
      <p className="min-w-0 flex-1 text-[11.5px] leading-relaxed text-mosh-faint">
        <span className="mosh-kicker text-[9.5px]">Admin</span>
        <br />
        Claim already used. Reset to run the real submit again — the 500 credits are taken back, so testing stays
        credit-neutral.
      </p>
      <Button
        variant="outline"
        size="sm"
        loading={isResetting}
        onClick={() => void resetFeedbackGift()}
        className="shrink-0"
      >
        Reset
      </Button>
    </div>
  );
}
