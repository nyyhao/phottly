'use client';
import type React from 'react';
import { EmptyState as MoshEmptyState } from '@/components/mosh/empty-state';
import { Skeleton, SkeletonAvatar } from '@/components/mosh/skeleton';
export function EmptyState({
  icon,
  title,
  copy,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  copy: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center">
      <MoshEmptyState
        illustration={
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-mosh-raised text-mosh-accent-text ring-1 ring-inset ring-mosh-raised-line">
            {icon}
          </span>
        }
        title={title}
        description={copy}
        actions={action}
      />
    </div>
  );
}
export function ConversationLoadingState() {
  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col justify-center gap-5" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className="flex items-center gap-3">
        <SkeletonAvatar size="md" className="size-12" />
        <div className="flex flex-col gap-2">
          <Skeleton radius="full" className="h-3 w-40" />
          <Skeleton radius="full" className="h-2.5 w-24" calm />
        </div>
      </div>
      <div className="space-y-3">
        <Skeleton radius="xl" className="h-16 w-4/5" />
        <Skeleton radius="xl" className="ml-auto h-16 w-3/5" calm />
        <Skeleton radius="xl" className="h-16 w-4/5" />
      </div>
    </div>
  );
}
