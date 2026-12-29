'use client';
import { useState } from 'react';
import { Button } from '@/components/mosh/button';
import { Checker } from '@/components/mosh/checker';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/mosh/dialog';
import { ArrowRight } from '@/components/mosh/icons';
import { Sticker } from '@/components/mosh/sticker';
const steps = [
  {
    title: 'Start with an idea',
    body: 'Open Create to turn a prompt into an image. For a consistent subject across a series, add a reference in the studio. Only upload photos you have permission to use.',
  },
  {
    title: 'Direct the shoot',
    body: 'Choose your model and frame count, then check the credit cost before generating. Edit a single photo, remix a frame, or use one as the starting point for a video.',
  },
  {
    title: 'Save the good ones',
    body: 'Your library keeps the results together. Download your favorites, or connect steps in Workflows to run the same process on another input.',
  },
];
export default function OnboardingModal({ isOpen, onComplete }: { isOpen: boolean; onComplete: () => void }) {
  const [step, setStep] = useState(0);
  const current = steps[step]!;
  const last = step === steps.length - 1;
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onComplete();
      }}
    >
      <DialogContent size="sm">
        <DialogHeader>
          <div className="mb-6 flex items-center gap-4">
            <Sticker rotate={-4}>Studio tour</Sticker>
            <Checker size={7} rows={2} className="w-16" />
          </div>
          <DialogTitle>{current.title}</DialogTitle>
          <DialogDescription>{current.body}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="flex items-center justify-between gap-3 pt-2">
            <Button variant="ghost" onClick={step === 0 ? onComplete : () => setStep(step - 1)}>
              {step === 0 ? 'Skip tour' : 'Back'}
            </Button>
            <span aria-live="polite" className="text-xs tabular-nums text-mosh-muted">
              {step + 1} / {steps.length}
            </span>
            <Button onClick={last ? onComplete : () => setStep(step + 1)}>
              {last ? 'Get started' : 'Next'}
              <ArrowRight />
            </Button>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
