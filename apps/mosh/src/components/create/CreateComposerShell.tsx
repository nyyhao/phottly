'use client';
import type { ReactNode } from 'react';
import { Send } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import { Textarea } from '@/components/mosh/textarea';
export function CreateComposerShell({
  prompt,
  onPromptChange,
  placeholder,
  maxLength = 4000,
  controls,
  costCredits,
  canGenerate,
  generating,
  onGenerate,
  error,
}: {
  prompt: string;
  onPromptChange: (value: string) => void;
  placeholder: string;
  maxLength?: number;
  controls: ReactNode;
  costCredits: number;
  canGenerate: boolean;
  generating: boolean;
  onGenerate: () => void;
  error?: string | null;
}) {
  const disabled = generating || !canGenerate;
  return (
    <div className="relative w-full shrink-0">
      <div className="px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-5 sm:pt-3 md:px-10">
        <div className="mx-auto w-full max-w-[940px]">
          {error ? <p className="mb-2 px-2 text-[12px] font-semibold text-mosh-danger-text">{error}</p> : null}
          <div className="rounded-[26px] bg-mosh-raised p-2.5 shadow-mosh-sheet ring-1 ring-inset ring-mosh-raised-line">
            <Textarea
              aria-label={placeholder}
              value={prompt}
              onChange={(event) => onPromptChange(event.target.value)}
              disabled={generating}
              minRows={2}
              maxRows={6}
              maxLength={maxLength}
              placeholder={placeholder}
              className="mb-2.5"
            />

            <div className="flex flex-wrap items-center gap-2">
              {controls}
              <Button
                size="lg"
                onClick={onGenerate}
                disabled={disabled}
                loading={generating}
                loadingText="Generating…"
                tag={`${costCredits} cr`}
                className="order-last w-full justify-center sm:ml-auto sm:w-auto"
              >
                <Send />
                Generate
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
