'use client';
import { AppBottomSheet } from './AppBottomSheet';
import { MODE_INFO } from './mode-info';
import type { ConversationComposerMode } from './studio-conversation-tab.types';
export function ModeInfoModal(props: { mode: ConversationComposerMode | null; onClose: () => void }) {
  const info = props.mode ? MODE_INFO[props.mode] : null;
  return (
    <AppBottomSheet
      open={Boolean(info)}
      onClose={props.onClose}
      eyebrow="About this mode"
      title={info?.title}
      subtitle={info?.tagline}
      zIndexClass="z-[130]"
    >
      {info && <p className="text-sm leading-relaxed text-mosh-muted">{info.body}</p>}
    </AppBottomSheet>
  );
}
