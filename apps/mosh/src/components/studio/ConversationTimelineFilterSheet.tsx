'use client';
import { Button } from '@/components/mosh/button';
import { Chip } from '@/components/mosh/chips';
import { SwitchRow } from '@/components/mosh/switch';
import { AppBottomSheet } from './AppBottomSheet';
import { TIMELINE_FILTER_OPTIONS, DEFAULT_TIMELINE_TYPE_FILTERS } from './studio-conversation-tab.constants';
import { isDefaultTimelineFilters } from './studio-conversation-tab.utils';
import type { ConversationTimelineTypeFilter } from './studio-conversation-tab.types';
function ConversationTimelineFilterSheet({
  open,
  onClose,
  filters,
  onFiltersChange,
}: {
  open: boolean;
  onClose: () => void;
  filters: Record<ConversationTimelineTypeFilter, boolean>;
  onFiltersChange: (next: Record<ConversationTimelineTypeFilter, boolean>) => void;
}) {
  const enabledCount = TIMELINE_FILTER_OPTIONS.filter((option) => filters[option.key]).length;
  const setOnly = (key: ConversationTimelineTypeFilter) => {
    onFiltersChange({
      feed: key === 'feed',
      hook: key === 'hook',
      selfie: key === 'selfie',
      video: key === 'video',
      avatar: key === 'avatar',
    });
  };
  return (
    <AppBottomSheet
      open={open}
      onClose={onClose}
      eyebrow="thread"
      title="Filter generations"
      subtitle="This thread only."
      maxWidthClass="sm:max-w-lg"
    >
      <div className="space-y-5 pb-2">
        <div className="flex flex-wrap gap-2">
          <Chip
            pressed={isDefaultTimelineFilters(filters)}
            onClick={() => onFiltersChange({ ...DEFAULT_TIMELINE_TYPE_FILTERS })}
          >
            Show all
          </Chip>
          {TIMELINE_FILTER_OPTIONS.map((option) => (
            <Button key={`only-${option.key}`} variant="soft" size="sm" onClick={() => setOnly(option.key)}>
              Only {option.label.toLowerCase()}
            </Button>
          ))}
        </div>

        <div className="rounded-mosh-md bg-mosh-fg/4 p-1">
          {TIMELINE_FILTER_OPTIONS.map((option) => {
            const Icon = option.icon;
            return (
              <SwitchRow
                key={option.key}
                label={
                  <span className="inline-flex items-center gap-2.5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-mosh-sm bg-mosh-fg/8 text-mosh-muted [&_svg]:size-4">
                      <Icon />
                    </span>
                    {option.label}
                  </span>
                }
                description={option.description}
                checked={filters[option.key]}
                onCheckedChange={(checked) => onFiltersChange({ ...filters, [option.key]: checked })}
              />
            );
          })}
        </div>

        <p className="text-center text-[11px] font-semibold leading-relaxed text-mosh-faint">
          {enabledCount === 0
            ? 'Select at least one type to see messages.'
            : `${enabledCount} of ${TIMELINE_FILTER_OPTIONS.length} types visible`}
        </p>
      </div>
    </AppBottomSheet>
  );
}
export { ConversationTimelineFilterSheet };
