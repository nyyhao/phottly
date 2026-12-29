'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { ArrowRight, LogOut } from '@/components/mosh/icons';
import { Alert, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { Button } from '@/components/mosh/button';
import { Card } from '@/components/mosh/card';
export type AuthFormState = {
  error?: string;
  success?: string;
};
type AuthFormAction = (state: AuthFormState, formData: FormData) => Promise<AuthFormState>;
type LogoutCardProps = {
  email?: string;
  action: AuthFormAction;
};
const INITIAL_STATE: AuthFormState = {};
export default function LogoutCard({ email, action }: LogoutCardProps) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  return (
    <Card className="text-left">
      <div className="flex flex-col items-center text-center">
        <span className="mb-1 grid size-14 shrink-0 place-items-center rounded-full bg-mosh-danger-soft text-mosh-danger-text">
          <LogOut className="size-6" />
        </span>
        <h2 className="text-[18px] font-extrabold leading-snug text-mosh-fg">Sign out?</h2>
      </div>

      <p className="mt-4 text-center text-[13px] leading-[1.55] text-mosh-muted">
        {email ? (
          <>
            You&apos;re signed in as <span className="break-all font-bold text-mosh-fg">{email}</span>.
            <br />
            <span className="text-mosh-faint">Signing out will end your session on this device.</span>
          </>
        ) : (
          'Signing out will end your session on this device.'
        )}
      </p>

      <form action={formAction} className="mt-5 flex flex-col gap-4">
        {state?.error ? (
          <Alert variant="danger">
            <AlertIcon />
            <AlertDescription className="min-w-0 flex-1">{state.error}</AlertDescription>
          </Alert>
        ) : null}

        <Button type="submit" block loading={pending} loadingText="Signing out…">
          <LogOut />
          Confirm sign out
        </Button>
      </form>

      <p className="mt-5 border-t border-mosh-line pt-4 text-center text-[13px] text-mosh-muted">
        Changed your mind?{' '}
        <Button asChild variant="link">
          <Link href="/app">
            Return to studio
            <ArrowRight data-icon="trailing" />
          </Link>
        </Button>
      </p>
    </Card>
  );
}
