'use client';
import { useMemo, useState } from 'react';
import { Film, Image as ImageIcon, ImagePlus, StickyNote, Type, UserFocus } from '@/components/mosh/icons';
import { SearchField } from '@/components/mosh/search-field';
import { cn } from '@/lib/utils';
import { NODE_TYPE_LABELS, type WorkflowNodeType } from '@/components/workflows/lib/types';
const NODE_META: Array<{
  type: WorkflowNodeType;
  description: string;
  icon: typeof Type;
}> = [
  { type: 'studioMode', description: 'Run a photoshoot, take selfies or write a prompt', icon: UserFocus },
  { type: 'imageGenerate', description: 'Render an image from prompt + refs', icon: ImageIcon },
  { type: 'videoGenerate', description: 'Render a video, optional start frame', icon: Film },
  { type: 'prompt', description: 'Text that feeds generators', icon: Type },
  { type: 'imageInput', description: 'Upload a reference image', icon: ImagePlus },
  { type: 'note', description: 'Comment, not executed', icon: StickyNote },
];
const GROUPS: Array<{
  title: string;
  types: WorkflowNodeType[];
}> = [
  { title: 'Generate', types: ['studioMode', 'imageGenerate', 'videoGenerate'] },
  { title: 'Compose', types: ['prompt', 'imageInput'] },
  { title: 'Misc', types: ['note'] },
];
const ACCENT_CLASS: Record<WorkflowNodeType, string> = {
  prompt: 'bg-mosh-paper/15 text-mosh-paper',
  imageInput: 'bg-mosh-blush/15 text-mosh-blush',
  imageGenerate: 'bg-mosh-pink/18 text-mosh-pink',
  videoGenerate: 'bg-mosh-pink-hi/18 text-mosh-pink-hi',
  studioMode: 'bg-mosh-pink/18 text-mosh-pink',
  note: 'bg-mosh-fg/10 text-mosh-faint',
};
export function NodePalette({
  onPick,
  filter,
  draggable = true,
}: {
  onPick: (type: WorkflowNodeType) => void;
  filter?: (type: WorkflowNodeType) => boolean;
  draggable?: boolean;
}) {
  const [query, setQuery] = useState('');
  const visibleGroups = useMemo(() => {
    const lowered = query.trim().toLowerCase();
    return GROUPS.map((group) => ({
      ...group,
      entries: NODE_META.filter((entry) => {
        if (!group.types.includes(entry.type)) return false;
        if (filter && !filter(entry.type)) return false;
        if (!lowered) return true;
        return (
          NODE_TYPE_LABELS[entry.type].toLowerCase().includes(lowered) ||
          entry.description.toLowerCase().includes(lowered)
        );
      }),
    })).filter((group) => group.entries.length > 0);
  }, [query, filter]);
  return (
    <div className="flex w-full flex-col gap-1">
      <SearchField
        aria-label="Search nodes"
        placeholder="Search nodes"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        size="sm"
        className="mb-1.5"
      />

      {visibleGroups.map((group) => (
        <div key={group.title} className="flex flex-col gap-0.5">
          <p className="mosh-kicker mb-1 mt-1.5 px-1 text-[9px] text-mosh-faint">{group.title}</p>
          {group.entries.map((entry) => {
            const Icon = entry.icon;
            return (
              <button
                key={entry.type}
                type="button"
                draggable={draggable}
                onDragStart={(event) => {
                  event.dataTransfer.setData('application/x-workflow-node-type', entry.type);
                  event.dataTransfer.effectAllowed = 'move';
                }}
                onClick={() => onPick(entry.type)}
                className={cn(
                  'mosh-focus-inset group flex items-center gap-2.5 rounded-[12px] px-2 py-2.5 text-left transition-colors hover:bg-mosh-fg/7 md:py-1.5',
                  draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
                )}
              >
                <span
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-[10px] md:size-6 md:rounded-[8px]',
                    ACCENT_CLASS[entry.type],
                  )}
                >
                  <Icon className="size-4 md:size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold text-mosh-fg md:text-[12px]">
                    {NODE_TYPE_LABELS[entry.type]}
                  </span>
                  <span className="block truncate text-[11px] leading-snug text-mosh-faint md:text-[10px]">
                    {entry.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      ))}

      {visibleGroups.length === 0 && <p className="px-2 py-2 text-[11px] text-mosh-faint">No matching nodes.</p>}
    </div>
  );
}
