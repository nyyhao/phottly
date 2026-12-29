import type { ConversationTimelineTypeFilter, TimelineItem } from './studio-conversation-tab.types';
import { DEFAULT_TIMELINE_TYPE_FILTERS } from './studio-conversation-tab.constants';
function timelineItemFilterKey(type: TimelineItem['type']): ConversationTimelineTypeFilter {
  switch (type) {
    case 'photoshoot':
      return 'feed';
    case 'hook':
      return 'hook';
    case 'wall_text':
      return 'selfie';
    case 'video':
      return 'video';
    case 'avatar':
      return 'avatar';
    default:
      return 'feed';
  }
}
export function timelineItemMatchesFilters(
  item: TimelineItem,
  filters: Record<ConversationTimelineTypeFilter, boolean>,
): boolean {
  return filters[timelineItemFilterKey(item.type)];
}
export function isDefaultTimelineFilters(filters: Record<ConversationTimelineTypeFilter, boolean>): boolean {
  return (Object.keys(DEFAULT_TIMELINE_TYPE_FILTERS) as ConversationTimelineTypeFilter[]).every(
    (key) => filters[key] === DEFAULT_TIMELINE_TYPE_FILTERS[key],
  );
}
