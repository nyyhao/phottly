import { type IconComponent } from '@/components/mosh/icons';
import type { ConversationComposerMode } from './studio-conversation-tab.types';
export type ChipState = {
  label: string;
  thumbUrl?: string | null;
};
export type StudioComposerProps = {
  mode: ConversationComposerMode;
  onModeChange: (mode: ConversationComposerMode) => void;
  onOpenSettings: () => void;
  onGenerate: () => void;
  generating: boolean;
  submitting?: boolean;
  canGenerate: boolean;
  creditCost: number;
  avatarChip?: ChipState;
  onOpenAvatarPicker?: () => void;
  customPrompt?: string;
  onCustomPromptChange?: (value: string) => void;
  videoCustomPrompt?: string;
  onVideoCustomPromptChange?: (value: string) => void;
  canUsePaidModes?: boolean;
  onPaidModeLockedClick?: () => void;
  isAdmin?: boolean;
};
export type ComposerModeEntry = {
  value: ConversationComposerMode;
  label: string;
  description: string;
  icon: IconComponent;
  requiresSubscription?: boolean;
  adminOnly?: boolean;
};
