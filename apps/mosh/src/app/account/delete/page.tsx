'use client';
import { errorMessage } from '@/lib/errors';
import { useState } from 'react';
import { requestDeletionResponse } from '@/contracts/accounts';
import { apiClient, paths } from '@/features/api';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, Shield, Trash2 } from '@/components/mosh/icons';
import { Alert, AlertContent, AlertDescription, AlertIcon, AlertTitle } from '@/components/mosh/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/mosh/alert-dialog';
import { Button } from '@/components/mosh/button';
import { Doodle } from '@/components/mosh/doodle';
import { Field } from '@/components/mosh/field';
import { Ground } from '@/components/mosh/ground';
import { IconButton } from '@/components/mosh/icon-button';
import { Input } from '@/components/mosh/input';
const CONSEQUENCES = [
  'Your active account identity will be removed',
  'Your generations and stored media will be deleted from active Phottly systems',
  'Your remaining credits will be forfeited',
  'Some billing, security, legal, backup, and processor records may be retained',
];
export default function DeleteAccountPage() {
  const [confirmText, setConfirmText] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isConfirmed = confirmText.toLowerCase() === 'delete my account';
  async function handleDelete() {
    setError(null);
    try {
      const data = await apiClient.request({
        method: 'POST',
        path: paths.meDeletion(),
        response: requestDeletionResponse,
      });
      if (data.outcome === 'failed') {
        throw new Error('Failed to delete account');
      }
      setIsSubmitted(true);
    } catch (err) {
      setError(errorMessage(err, 'Failed to submit request'));
      throw err;
    }
  }
  if (isSubmitted) {
    return (
      <Ground tone="ink" className="flex min-h-[100svh] items-center justify-center p-6">
        <div className="flex w-full max-w-md flex-col items-center text-center">
          <Doodle kind="check" draw="mount" stroke={5} className="size-14 text-mosh-doodle" />
          <h1 className="mosh-display mt-6 text-[36px] text-mosh-fg">Account deleted</h1>
          <p className="mt-3 text-[14px] leading-relaxed text-mosh-muted">
            Your account and associated active Phottly data have been deleted. Some billing, security, legal,
            backup, and third-party processor records may remain where required or permitted by law.
          </p>
          <Button
            className="mt-8"
            size="lg"
            onClick={() => {
              window.location.href = '/logout';
            }}
          >
            Sign out
          </Button>
        </div>
      </Ground>
    );
  }
  return (
    <Ground tone="ink" className="min-h-[100svh]">
      <header className="border-b border-mosh-line p-4">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <IconButton aria-label="Back to studio" variant="soft" asChild>
            <Link href="/app">
              <ArrowLeft />
            </Link>
          </IconButton>
          <div>
            <p className="mosh-kicker text-[10px] text-mosh-faint">Account settings</p>
            <h1 className="text-[15px] font-extrabold text-mosh-fg">Delete account</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md p-6">
        <Alert variant="danger" className="mb-5">
          <AlertIcon>
            <AlertTriangle />
          </AlertIcon>
          <AlertContent>
            <AlertTitle>This action is permanent</AlertTitle>
            <AlertDescription>
              This will immediately delete your account. Please be certain before continuing.
            </AlertDescription>
            <ul className="mt-3 flex flex-col gap-1.5">
              {CONSEQUENCES.map((line) => (
                <li key={line} className="flex items-start gap-2 text-[12px] text-mosh-muted">
                  <span aria-hidden className="mt-[7px] size-1 shrink-0 rounded-full bg-current" />
                  {line}
                </li>
              ))}
            </ul>
          </AlertContent>
        </Alert>

        <Alert variant="info" className="mb-6">
          <AlertIcon>
            <Shield />
          </AlertIcon>
          <AlertDescription>
            This action cannot be undone. Contact the studio operator if you need help. address on your account.
          </AlertDescription>
        </Alert>

        <div className="flex flex-col gap-3">
          <AlertDialog
            onOpenChange={(open) => {
              if (!open) {
                setConfirmText('');
                setError(null);
              }
            }}
          >
            <AlertDialogTrigger asChild>
              <Button variant="danger" block>
                <Trash2 />
                Delete account
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>
                Your account, generations and stored media are deleted from active Phottly systems, and any
                remaining credits are forfeited. This can&apos;t be undone.
              </AlertDialogDescription>

              <Field label='Type "delete my account" to confirm' controlId="delete-confirm" className="mt-5">
                <Input
                  value={confirmText}
                  onChange={(event) => setConfirmText(event.target.value)}
                  placeholder="delete my account"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </Field>

              {error ? (
                <Alert variant="danger" className="mt-4">
                  <AlertIcon />
                  <AlertDescription className="min-w-0 flex-1">{error}</AlertDescription>
                </Alert>
              ) : null}

              <AlertDialogFooter>
                <AlertDialogCancel>Keep my account</AlertDialogCancel>
                <AlertDialogAction
                  variant="danger"
                  disabled={!isConfirmed}
                  loadingText="Deleting…"
                  onConfirm={handleDelete}
                >
                  Delete account
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <Button asChild variant="outline" block>
            <Link href="/app">Cancel</Link>
          </Button>
        </div>
      </main>
    </Ground>
  );
}
