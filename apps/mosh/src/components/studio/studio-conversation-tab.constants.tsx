import {
  Image as ImageIcon,
  Smartphone,
  type IconComponent,
  User,
  Video as VideoIcon,
} from '@/components/mosh/icons';
import type { ConversationTimelineTypeFilter } from './studio-conversation-tab.types';
export const DEFAULT_TIMELINE_TYPE_FILTERS: Record<ConversationTimelineTypeFilter, boolean> = {
  feed: true,
  hook: true,
  selfie: true,
  video: true,
  avatar: true,
};
export const TIMELINE_FILTER_OPTIONS: ReadonlyArray<{
  key: ConversationTimelineTypeFilter;
  label: string;
  description: string;
  icon: IconComponent;
}> = [
  {
    key: 'feed',
    label: 'Photoshoot',
    description: 'Lifestyle and editorial shots',
    icon: ImageIcon,
  },
  {
    key: 'selfie',
    label: 'Selfies',
    description: 'Candid mirror and phone shots',
    icon: Smartphone,
  },
  {
    key: 'video',
    label: 'Videos',
    description: 'Generated video clips',
    icon: VideoIcon,
  },
  {
    key: 'avatar',
    label: 'Avatars',
    description: 'Custom avatar creation rows',
    icon: User,
  },
];
export const TRANSPARENT_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
export const MAX_TIMELINE_SKELETON_COUNT = 12;
export const TIMELINE_REFUND_SUB = 'Credits refunded automatically';
export const TIMELINE_FAILED_HEAD = 'Failed';
export const TIMELINE_PROVIDER_HEAD = "Couldn't generate";
export const TIMELINE_SAFETY_HEAD = 'Removed by content safety';
