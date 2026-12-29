import {
  Image as ImageIcon,
  Lightbulb,
  Pencil,
  PenNib,
  Shuffle,
  Smartphone,
  Video as VideoIcon,
} from '@/components/mosh/icons';
import type { ConversationComposerMode } from './studio-conversation-tab.types';
import type { ComposerModeEntry } from './StudioComposer.types';
export const CUSTOM_PROMPT_MAX_LENGTH = 4000;
export const VIDEO_CUSTOM_PROMPT_MAX_LENGTH = 1500;
export const COMPOSER_MODES: ComposerModeEntry[] = [
  {
    value: 'photoshoot',
    label: 'Photoshoot',
    description: 'Feed photoshoots',
    icon: ImageIcon,
  },
  {
    value: 'wall_text',
    label: 'Selfies',
    description: 'Phone selfies',
    icon: Smartphone,
  },
  {
    value: 'variations',
    label: 'Remix',
    description: 'More angles of one look',
    icon: Shuffle,
    requiresSubscription: true,
  },
  {
    value: 'edit',
    label: 'Edit',
    description: 'Edit with a sentence',
    icon: Pencil,
  },
  {
    value: 'custom',
    label: 'Free mode',
    description: 'Your prompt, billed per image',
    icon: PenNib,
  },
  {
    value: 'inspiration',
    label: 'Inspiration',
    description: 'Any photo, with you in it',
    icon: Lightbulb,
  },
  {
    value: 'video',
    label: 'Video',
    description: 'Still to short clip',
    icon: VideoIcon,
    requiresSubscription: true,
  },
];
export const MODE_LABEL_BY_VALUE: Record<ConversationComposerMode, string> = {
  photoshoot: 'Photoshoot',
  wall_text: 'Selfies',
  variations: 'Remix',
  edit: 'Edit',
  custom: 'Free mode',
  inspiration: 'Inspiration',
  video: 'Video',
};
export const MODE_PILL_LABEL_BY_VALUE: Record<ConversationComposerMode, string> = {
  photoshoot: 'Photoshoot',
  wall_text: 'Selfies',
  variations: 'Remix',
  edit: 'Edit',
  custom: 'Free mode',
  inspiration: 'Inspo',
  video: 'Video',
};
