'use client';
import type { ReactNode } from 'react';
import { Sheet, SheetContent } from '@/components/mosh/sheet';
export function RiotCastDrawer({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent
        side="left"
        size="md"
        showClose={false}
        aria-label="Cast"
        aria-describedby={undefined}
        className="max-w-[460px]"
      >
        {children}
      </SheetContent>
    </Sheet>
  );
}
