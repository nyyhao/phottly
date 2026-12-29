'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Mail } from '@/components/mosh/icons';
import { Alert, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { Button } from '@/components/mosh/button';
import { Card } from '@/components/mosh/card';
import { Doodle } from '@/components/mosh/doodle';
import { Field, FieldError } from '@/components/mosh/field';
import { Input } from '@/components/mosh/input';
import { requestPasswordReset } from '@/server/composition/http/auth-actions';
function useAutofocusOnFinePointer() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches && window.innerWidth > 768;
    if (fine) ref.current?.focus();
  }, []);
  return ref;
}
export function ForgotPasswordCard() {
  const emailRef = useAutofocusOnFinePointer();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const email = String(new FormData(event.currentTarget).get('email') ?? '');
    setPending(true);
    setError(null);
    try {
      const result = await requestPasswordReset({ email });
      if (!result.ok) {
        setError(result.error.fieldErrors?.email ?? result.error.message);
        return;
      }
      setSent(true);
    } finally {
      setPending(false);
    }
  }
  if (sent) {
    return (
      <Card className="text-left">
        <div className="flex flex-col items-center text-center">
          <Doodle kind="check" draw="mount" stroke={5} className="size-12 text-mosh-doodle" />
          <h2 className="mt-4 text-[18px] font-extrabold leading-snug text-mosh-fg">Check your email</h2>
          <p className="mt-1 text-[13px] text-mosh-muted">We&apos;ve sent a password reset link.</p>
        </div>

        <Alert variant="success" className="mt-5">
          <AlertIcon />
          <AlertDescription className="min-w-0 flex-1">
            If an account exists for that address, a reset link is on its way.
          </AlertDescription>
        </Alert>

        <p className="mt-4 text-center text-[12.5px] text-mosh-faint">
          Didn&apos;t receive the email? Check spam or try again.
        </p>

        <Button asChild variant="secondary" block className="mt-5">
          <Link href="/sign-in">
            <ArrowLeft />
            Back to sign in
          </Link>
        </Button>
      </Card>
    );
  }
  return (
    <Card className="text-left">
      <div>
        <h2 className="text-[18px] font-extrabold leading-snug text-mosh-fg">Forgot password</h2>
        <p className="mt-1 text-[13px] text-mosh-muted">Enter your email to receive a reset link.</p>
      </div>

      <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-4">
        <Field label="Email" controlId="email">
          <Input
            ref={emailRef}
            name="email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            required
            leading={<Mail className="size-4" />}
          />
        </Field>

        {error ? <FieldError role="alert">{error}</FieldError> : null}

        <Button type="submit" block loading={pending} loadingText="Sending…">
          Send reset link
          <ArrowRight data-icon="trailing" />
        </Button>
      </form>

      <p className="mt-5 border-t border-mosh-line pt-4 text-center text-[13px] text-mosh-muted">
        Remember your password?{' '}
        <Button asChild variant="link">
          <Link href="/sign-in">Sign in</Link>
        </Button>
      </p>
    </Card>
  );
}
