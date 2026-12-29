'use client';
import { useIsModeVisible } from '@/modes/_kit/mode-visibility';
import { STUDIO_KEYS } from '@/components/studio/available-settings';
import { Lock } from '@/components/mosh/icons';
import { cn } from '@/lib/utils';
import { ChoiceCard, ChoiceCards } from '@/components/mosh/choice-cards';
import { useSettingsLayout } from './settings/RiotSettingsParts';
import { COMPOSER_MODES } from '@/components/studio/StudioComposer.constants';
import type { ConversationComposerMode } from '@/components/studio/studio-conversation-tab.types';
const GROUPS: {
  title: string;
  modes: ConversationComposerMode[];
}[] = [
  { title: 'Shoot', modes: ['custom', 'photoshoot', 'wall_text'] },
  { title: 'Rework', modes: ['variations', 'edit'] },
  { title: 'Motion', modes: ['video'] },
];
export function RiotModeNav({
  mode,
  onModeChange,
  canUsePaidModes = true,
  onPaidModeLockedClick,
  isAdmin = false,
}: {
  mode: ConversationComposerMode;
  onModeChange: (mode: ConversationComposerMode) => void;
  canUsePaidModes?: boolean;
  onPaidModeLockedClick?: () => void;
  isAdmin?: boolean;
}) {
  const visible = useIsModeVisible();
  const available = COMPOSER_MODES.filter(
    (entry) => (isAdmin || !entry.adminOnly) && visible(STUDIO_KEYS[entry.value]),
  );
  const cards = useSettingsLayout() === 'sheet';
  return (
    <nav aria-label="Generation mode" className="flex flex-col gap-3.5 py-1">
      {GROUPS.map((group) => {
        const entries = group.modes
          .map((value) => available.find((entry) => entry.value === value))
          .filter((entry): entry is (typeof available)[number] => Boolean(entry));
        if (entries.length === 0) return null;
        return (
          <div key={group.title}>
            <p className="mosh-kicker mb-1 px-3.5 !text-[9.5px] text-mosh-faint">{group.title}</p>
            {cards ? (
              <ChoiceCards
                aria-label={group.title}
                layout="grid"
                value={mode}
                onValueChange={(next) => onModeChange(next as ConversationComposerMode)}
              >
                {entries.map((entry) => {
                  const Icon = entry.icon;
                  const locked = entry.requiresSubscription === true && !canUsePaidModes;
                  const label = entry.label;
                  const badge = locked ? <Lock className="size-3.5 shrink-0" aria-hidden /> : undefined;
                  return (
                    <ChoiceCard
                      key={entry.value}
                      value={entry.value}
                      title={label}
                      description={locked ? 'Upgrade to unlock' : entry.description}
                      media={<Icon />}
                      badge={badge}
                      aria-label={`${label}${locked ? ' (locked)' : ''}`}
                      onClick={(event) => {
                        if (!locked) return;
                        event.preventDefault();
                        onPaidModeLockedClick?.();
                      }}
                    />
                  );
                })}
              </ChoiceCards>
            ) : (
              <ul role="radiogroup" aria-label={group.title} className="flex flex-col gap-0.5">
                {entries.map((entry) => {
                  const Icon = entry.icon;
                  const active = entry.value === mode;
                  const locked = entry.requiresSubscription === true && !canUsePaidModes;
                  const label = entry.label;
                  const badge = locked ? <Lock className="h-3.5 w-3.5 shrink-0" /> : null;
                  const select = () => {
                    if (locked) onPaidModeLockedClick?.();
                    else onModeChange(entry.value);
                  };
                  return (
                    <li key={entry.value}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={active}
                        aria-label={`${entry.label}${locked ? ' (locked)' : ''}`}
                        title={entry.description}
                        onClick={select}
                        className={cn(
                          'mosh-focus mosh-press group flex h-[38px] w-full items-center gap-3 rounded-full pl-3.5 pr-3 text-left text-[13.5px] font-bold transition-colors',
                          active
                            ? 'bg-mosh-primary text-mosh-primary-fg'
                            : locked
                              ? 'text-mosh-faint hover:bg-mosh-fg/4 hover:text-mosh-muted'
                              : 'text-mosh-muted hover:bg-mosh-fg/6 hover:text-mosh-fg',
                        )}
                      >
                        <Icon className="h-[18px] w-[18px] shrink-0" />
                        <span className="min-w-0 flex-1 truncate">{label}</span>
                        {badge}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}
