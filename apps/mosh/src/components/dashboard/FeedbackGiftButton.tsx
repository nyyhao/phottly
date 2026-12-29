'use client';
import { Gift, X } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import { IconButton } from '@/components/mosh/icon-button';
import { useFeedbackGift } from '@/providers/FeedbackGiftContext';
export function FeedbackGiftButton({ onOpen }: { onOpen?: () => void }) {
  const { showButton, rewardCredits, openFeedbackGift, dismissButton, canReset, status } = useFeedbackGift();
  if (!showButton) return null;
  const claimed = canReset && status?.claimed;
  return (
    <div className="flex items-center gap-1">
      <Button
        size="sm"
        variant="soft"
        className="flex-1"
        onClick={() => {
          onOpen?.();
          openFeedbackGift();
        }}
        aria-label={claimed ? 'Manage feedback reward' : `Leave feedback and get ${rewardCredits} free credits`}
      >
        <Gift />
        {claimed ? 'Feedback sent' : `Feedback +${rewardCredits}`}
      </Button>
      <IconButton variant="ghost" size="sm" aria-label="Dismiss feedback offer" onClick={dismissButton}>
        <X />
      </IconButton>
    </div>
  );
}
