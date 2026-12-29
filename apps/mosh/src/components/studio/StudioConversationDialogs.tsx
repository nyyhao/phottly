'use client';
import { useCallback, useState } from 'react';
import { Hourglass, Trash2 } from '@/components/mosh/icons';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogConfirmPhrase,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/mosh/alert-dialog';
import { Button } from '@/components/mosh/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/mosh/dialog';
import { Field } from '@/components/mosh/field';
import { Input } from '@/components/mosh/input';
export function RenamePersonaDialog({
  open,
  onClose,
  initialName,
  saving,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  initialName: string;
  saving: boolean;
  onSave: (name: string) => Promise<void>;
}) {
  const [draftState, setDraftState] = useState(() => ({
    initialName,
    value: initialName,
  }));
  const draft = draftState.initialName === initialName ? draftState.value : initialName;
  const setDraft = useCallback(
    (value: string) =>
      setDraftState({
        initialName,
        value,
      }),
    [initialName],
  );
  const trimmed = draft.trim();
  const canSave = trimmed !== initialName.trim() && !saving;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent size="sm">
        <DialogHeader kicker="Cast">
          <DialogTitle>Rename avatar</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Field label="Display name">
            <Input
              value={draft}
              maxLength={140}
              disabled={saving}
              autoFocus
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && canSave) {
                  event.preventDefault();
                  void onSave(trimmed);
                }
              }}
            />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="soft" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void onSave(trimmed)} disabled={!canSave} loading={saving} loadingText="Saving">
            Save name
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
export function DeleteConversationDialog({
  open,
  onClose,
  personaName,
  personaNameFull,
  deleting,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  personaName: string | null;
  personaNameFull?: string | null;
  deleting: boolean;
  onConfirm: () => Promise<void>;
}) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      tone="danger"
      confirmPhrase="DELETE"
    >
      <AlertDialogContent>
        <AlertDialogTitle>
          Delete conversation
          {personaName ? (
            <>
              {' '}
              with{' '}
              <span
                className="text-mosh-danger-text [overflow-wrap:anywhere]"
                title={personaNameFull && personaNameFull !== personaName ? personaNameFull : undefined}
              >
                {personaName}
              </span>
            </>
          ) : null}
          ?
        </AlertDialogTitle>
        <AlertDialogDescription>This permanently wipes:</AlertDialogDescription>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px] leading-relaxed text-mosh-muted marker:text-mosh-danger-text">
          <li>The avatar identity itself.</li>
          <li>Every photoshoot and selfie generated in this thread.</li>
          <li>Every video saved in this thread.</li>
          <li>All associated images (cannot be undone).</li>
        </ul>
        <AlertDialogConfirmPhrase />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction onConfirm={onConfirm} loading={deleting} loadingText="Deleting…">
            <Trash2 />
            Delete forever
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
export function FirstGenerationNoticeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent size="sm">
        <DialogHeader kicker="First generation">
          <span
            aria-hidden
            className="mb-4 grid size-11 place-items-center rounded-full bg-mosh-fg/10 text-mosh-fg [&_svg]:size-[20px] [&_svg]:stroke-[1.8]"
          >
            <Hourglass />
          </span>
          <DialogTitle>This can take a few minutes</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <p className="text-[14px] leading-relaxed text-mosh-muted">
            Renders in the background. Finished results land in this thread.
          </p>
        </DialogBody>
        <DialogFooter>
          <Button onClick={onClose}>Got it</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
export function CancelGenerationDialog({
  open,
  onClose,
  cancelling,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  cancelling: boolean;
  onConfirm: () => Promise<void>;
}) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      tone="danger"
    >
      <AlertDialogContent>
        <AlertDialogTitle>Cancel this generation?</AlertDialogTitle>
        <AlertDialogDescription>
          This removes the message from your thread and stops the job if it is still running.
        </AlertDialogDescription>
        <p className="mt-2 text-[13px] leading-relaxed text-mosh-muted">
          Credits may not be refunded if the run already progressed far enough.
        </p>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={cancelling}>Keep generating</AlertDialogCancel>
          <AlertDialogAction onConfirm={onConfirm} loading={cancelling} loadingText="Cancelling…">
            Yes, cancel generation
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
