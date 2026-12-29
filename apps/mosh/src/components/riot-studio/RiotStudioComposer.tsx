'use client';
import { forwardRef, useCallback, useEffect, useState, type ReactNode } from 'react';
import { Info } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import { Textarea } from '@/components/mosh/textarea';
import { formatCredits } from '@/components/dashboard/Sidebar.utils';
import { useAppUser } from '@/providers/AppUserContext';
import type { StudioComposerProps } from '@/components/studio/StudioComposer.types';
import {
  COMPOSER_MODES,
  CUSTOM_PROMPT_MAX_LENGTH,
  MODE_LABEL_BY_VALUE,
  MODE_PILL_LABEL_BY_VALUE,
  VIDEO_CUSTOM_PROMPT_MAX_LENGTH,
} from '@/components/studio/StudioComposer.constants';
import { ModeInfoModal } from '@/components/studio/ModeInfoModal';
import type { ConversationComposerMode } from '@/components/studio/studio-conversation-tab.types';
import { RiotModeNav } from './RiotModeNav';
import { ComposerChip, ComposerProvider, SettingsLayoutProvider } from './settings/RiotSettingsParts';
type ComposerProps = Omit<StudioComposerProps, 'onOpenSettings' | 'avatarChip' | 'onOpenAvatarPicker'> & {
  showModePicker: boolean;
  children: ReactNode;
};
export const RiotStudioComposer = forwardRef<HTMLElement, ComposerProps>(function RiotStudioComposer(
  {
    mode,
    onModeChange,
    onGenerate,
    submitting = false,
    canGenerate,
    creditCost,
    customPrompt = '',
    onCustomPromptChange,
    videoCustomPrompt = '',
    onVideoCustomPromptChange,
    canUsePaidModes = true,
    onPaidModeLockedClick,
    isAdmin = false,
    showModePicker,
    children,
  },
  ref,
) {
  const { credits } = useAppUser();
  const [card, setCard] = useState<HTMLDivElement | null>(null);
  const cardRef = useCallback((node: HTMLDivElement | null) => setCard(node), []);
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);
  const footerRef = useCallback((node: HTMLDivElement | null) => setFooter(node), []);
  const [infoMode, setInfoMode] = useState<ConversationComposerMode | null>(null);
  const showImagePrompt = (mode === 'custom' || mode === 'edit') && onCustomPromptChange != null;
  const showVideoPrompt = mode === 'video' && onVideoCustomPromptChange != null;
  const showPrompt = showImagePrompt || showVideoPrompt;
  const promptValue = showVideoPrompt ? videoCustomPrompt : customPrompt;
  const onPromptChange = showVideoPrompt ? onVideoCustomPromptChange : onCustomPromptChange;
  const promptMax = showVideoPrompt ? VIDEO_CUSTOM_PROMPT_MAX_LENGTH : CUSTOM_PROMPT_MAX_LENGTH;
  const promptPlaceholder = showVideoPrompt
    ? 'Describe the motion, camera and pacing…'
    : mode === 'edit'
      ? 'What would you change in this photo?'
      : 'Describe the shots you want to create…';
  const generateDisabled = submitting || !canGenerate;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && !generateDisabled) {
        event.preventDefault();
        onGenerate();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [generateDisabled, onGenerate]);
  const ModeIcon = COMPOSER_MODES.find((entry) => entry.value === mode)?.icon;
  const remaining = credits - creditCost;
  return (
    <section
      ref={ref}
      aria-label="Generate"
      className="relative z-20 shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 lg:px-6 lg:pb-5 lg:pt-3"
    >
      <div
        ref={cardRef}
        className="relative mx-auto w-full max-w-[980px] rounded-[26px] bg-mosh-raised p-2.5 shadow-mosh-sheet ring-1 ring-inset ring-mosh-raised-line"
      >
        <ComposerProvider card={card} footer={footer}>
          {showPrompt && (
            <Textarea
              aria-label="Prompt"
              value={promptValue}
              onChange={(event) => onPromptChange?.(event.target.value)}
              disabled={submitting}
              minRows={1}
              maxRows={6}
              maxLength={promptMax}
              placeholder={promptPlaceholder}
              className="mb-2.5"
            />
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))] [&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-1">
            {showModePicker && (
              <ComposerChip
                title="Mode"
                summary={MODE_PILL_LABEL_BY_VALUE[mode]}
                icon={ModeIcon ? <ModeIcon className="h-4 w-4" /> : undefined}
              >
                <RiotModeNav
                  mode={mode}
                  onModeChange={onModeChange}
                  canUsePaidModes={canUsePaidModes}
                  onPaidModeLockedClick={onPaidModeLockedClick}
                  isAdmin={isAdmin}
                />
                <Button variant="outline" size="sm" onClick={() => setInfoMode(mode)} className="mt-4">
                  <Info />
                  How {MODE_LABEL_BY_VALUE[mode]} works
                </Button>
              </ComposerChip>
            )}
            <SettingsLayoutProvider layout="chips">{children}</SettingsLayoutProvider>
          </div>

          <div className="mt-2.5 flex items-center gap-2 border-t border-mosh-line pt-2.5 md:gap-2.5">
            <div
              ref={footerRef}
              className="flex shrink-0 items-center gap-2 empty:hidden max-md:[&_[role=spinbutton]]:min-w-[58px]"
            />
            <p className="hidden min-w-0 flex-1 truncate px-1 text-[12px] font-semibold text-mosh-faint md:block">
              {remaining >= 0
                ? `${formatCredits(remaining)} credits left after this run`
                : `Needs ${formatCredits(creditCost - credits)} more credits`}
            </p>
            <div className="flex min-w-0 flex-1 justify-end md:flex-none">
              <Button
                size="lg"
                onClick={onGenerate}
                disabled={generateDisabled}
                loading={submitting}
                loadingText="Generating…"
                tag={`${creditCost.toLocaleString()} cr`}
                title={
                  remaining >= 0
                    ? `${formatCredits(remaining)} credits left after this run · ⌘ + Enter`
                    : 'Not enough credits for this run'
                }
                className="w-full justify-between pl-4 max-md:gap-2 max-md:tracking-[0.04em] max-md:[&_[data-slot=button-tag]]:px-2.5 md:w-auto md:justify-center md:pl-7"
              >
                Generate
              </Button>
            </div>
          </div>
        </ComposerProvider>
      </div>

      <ModeInfoModal mode={infoMode} onClose={() => setInfoMode(null)} />
    </section>
  );
});
