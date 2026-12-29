'use client';
import { useEffect, useRef, useState, type FormEvent, type Ref } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock } from '@/components/mosh/icons';
import { Alert, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { Button } from '@/components/mosh/button';
import { Card } from '@/components/mosh/card';
import { Doodle } from '@/components/mosh/doodle';
import { Field, FieldHint } from '@/components/mosh/field';
import { Input } from '@/components/mosh/input';
import { Spinner } from '@/components/mosh/spinner';
import { completePasswordReset } from '@/server/composition/http/auth-actions';
function useAutofocusOnFinePointer() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches && window.innerWidth > 768;
    if (fine) ref.current?.focus();
  }, []);
  return ref;
}
function PasswordField({
  id,
  name,
  label,
  inputRef,
  autoComplete,
}: {
  id: string;
  name: string;
  label: string;
  inputRef?: Ref<HTMLInputElement>;
  autoComplete?: string;
}) {
  return (
    <Field label={label} controlId={id}>
      <Input
        ref={inputRef}
        name={name}
        type="password"
        required
        minLength={10}
        autoComplete={autoComplete}
        leading={<Lock className="size-4" />}
      />
    </Field>
  );
}
export function ResetPasswordCard({ tokenHash }: { tokenHash: string | null }) {
  const router = useRouter();
  const passwordRef = useAutofocusOnFinePointer();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => router.push('/app'), 2000);
    return () => window.clearTimeout(timer);
  }, [done, router]);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !tokenHash) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    const confirmPassword = String(form.get('confirmPassword') ?? '');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await completePasswordReset({ tokenHash, newPassword: password });
      if (!result.ok) {
        setError(result.error.fieldErrors?.newPassword ?? 'This reset link has expired — request a new one.');
        return;
      }
      setDone(true);
    } finally {
      setPending(false);
    }
  }
  if (done) {
    return (
      <Card className="text-left">
        <div className="flex flex-col items-center text-center">
          <Doodle kind="check" draw="mount" stroke={5} className="size-12 text-mosh-doodle" />
          <h2 className="mt-4 text-[18px] font-extrabold leading-snug text-mosh-fg">Password updated</h2>
          <p className="mt-1 text-[13px] text-mosh-muted">Your password has been reset.</p>
        </div>

        <Alert variant="success" className="mt-5">
          <AlertIcon />
          <AlertDescription className="min-w-0 flex-1">You are signed in with your new password.</AlertDescription>
        </Alert>

        <div className="mt-5 flex flex-col items-center gap-3">
          <p className="text-[12.5px] text-mosh-faint">Redirecting you to the studio…</p>
          <Spinner size="sm" label="Redirecting" className="text-mosh-faint" />
        </div>
      </Card>
    );
  }
  if (!tokenHash) {
    return (
      <Card className="text-left">
        <div>
          <h2 className="text-[18px] font-extrabold leading-snug text-mosh-fg">Reset link needed</h2>
          <p className="mt-1 text-[13px] text-mosh-muted">
            This page only works from the link in your reset email.
          </p>
        </div>

        <Button asChild variant="secondary" block className="mt-5">
          <Link href="/forgot-password">Request a reset link</Link>
        </Button>
      </Card>
    );
  }
  return (
    <Card className="text-left">
      <div>
        <h2 className="text-[18px] font-extrabold leading-snug text-mosh-fg">Set a new password</h2>
        <p className="mt-1 text-[13px] text-mosh-muted">Choose a strong password for your account.</p>
      </div>

      <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-4">
        <PasswordField
          id="password"
          name="password"
          label="New password"
          inputRef={passwordRef}
          autoComplete="new-password"
        />
        <PasswordField
          id="confirmPassword"
          name="confirmPassword"
          label="Confirm new password"
          autoComplete="new-password"
        />

        <FieldHint>Password must be at least 10 characters</FieldHint>

        {error ? (
          <Alert variant="danger">
            <AlertIcon />
            <AlertDescription className="min-w-0 flex-1">{error}</AlertDescription>
          </Alert>
        ) : null}

        <Button type="submit" block loading={pending} loadingText="Updating…">
          Update password
        </Button>
      </form>
    </Card>
  );
}
