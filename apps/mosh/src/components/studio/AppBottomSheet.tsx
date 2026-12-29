'use client';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/mosh/dialog';
type AppBottomSheetProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  eyebrow?: string;
  subtitle?: string;
  children: ReactNode;
  variant?: 'sheet' | 'dialog';
  maxWidthClass?: string;
  contentClassName?: string;
  zIndexClass?: string;
};
export function AppBottomSheet({
  open,
  onClose,
  title,
  eyebrow,
  subtitle,
  children,
  maxWidthClass = 'sm:max-w-2xl',
  contentClassName,
  zIndexClass,
}: AppBottomSheetProps) {
  const hasHeader = Boolean(title || eyebrow || subtitle);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent aria-label={hasHeader ? undefined : 'panel'} className={cn(maxWidthClass, zIndexClass)}>
        {hasHeader ? (
          <DialogHeader kicker={eyebrow}>
            {title ? <DialogTitle>{title}</DialogTitle> : null}
            {subtitle ? <DialogDescription>{subtitle}</DialogDescription> : null}
          </DialogHeader>
        ) : null}
        <DialogBody className={contentClassName}>{children}</DialogBody>
      </DialogContent>
    </Dialog>
  );
}
