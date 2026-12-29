'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Turnstile } from './turnstile';
import { useRouter } from 'next/navigation';
import { Alert, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { Button } from '@/components/mosh/button';
import { Field, FieldError } from '@/components/mosh/field';
import { Input } from '@/components/mosh/input';
import { signInWithPassword, signUpWithPassword } from '@/server/composition/http/auth-actions';
function safeRedirect(target: string | null | undefined): string {
  const fallback = '/app';
  const value = target?.trim();
  if (!value) return fallback;
  let resolved: URL;
  try {
    resolved = new URL(value, 'https://redirect.invalid');
  } catch {
    return fallback;
  }
  if (resolved.origin !== 'https://redirect.invalid') return fallback;
  const path = resolved.pathname + resolved.search + resolved.hash;
  if (path.startsWith('//') || path.startsWith('/sign-in') || path.startsWith('/sign-up')) return fallback;
  return path;
}
type PanelState = {
  error?: string;
  fieldErrors?: Readonly<Record<string, string>>;
};
export function PasswordPanel({ isSignUp, redirectTo }: { isSignUp: boolean; redirectTo: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [state, setState] = useState<PanelState>({});
  const siteKey = isSignUp ? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY : undefined;
  const [token, setToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [pendingConfirmation, setPendingConfirmation] = useState(false);
  if (pendingConfirmation)
    return (
      <Alert className="mt-5">
        <AlertDescription>Check your inbox to confirm your email, then sign in.</AlertDescription>
      </Alert>
    );
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '');
    const password = String(form.get('password') ?? '');
    const confirmPassword = String(form.get('confirmPassword') ?? '');
    if (isSignUp && password !== confirmPassword) {
      setState({ fieldErrors: { confirmPassword: 'Passwords do not match.' } });
      return;
    }
    setPending(true);
    setState({});
    try {
      const result = isSignUp
        ? await signUpWithPassword({ email, password, humanVerificationToken: token })
        : await signInWithPassword({ email, password });
      if (!result.ok) {
        if (result.error.code === 'identity.confirm_email') {
          setPendingConfirmation(true);
          return;
        }

        setState({
          error: result.error.fieldErrors ? undefined : result.error.message,
          fieldErrors: result.error.fieldErrors,
        });
        return;
      }
      router.push(safeRedirect(redirectTo));
      router.refresh();
    } catch {
      setState({ error: 'Unable to reach the studio. Try again.' });
    } finally {
      if (siteKey) {
        setToken(null);
        setAttempt((v) => v + 1);
      }
      setPending(false);
    }
  }
  return (
    <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
      <Field label="Email" controlId="studio-email">
        <Input name="email" type="email" required autoComplete="email" />
        {state.fieldErrors?.email ? <FieldError>{state.fieldErrors.email}</FieldError> : null}
      </Field>

      <Field label="Password" controlId="studio-password">
        <Input
          name="password"
          type="password"
          required
          minLength={isSignUp ? 10 : 1}
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
        />
        {state.fieldErrors?.password ? <FieldError>{state.fieldErrors.password}</FieldError> : null}
      </Field>

      {isSignUp && (
        <Field label="Confirm password" controlId="studio-confirm">
          <Input
            name="confirmPassword"
            type="password"
            required
            minLength={isSignUp ? 10 : 1}
            autoComplete="new-password"
          />
          {state.fieldErrors?.confirmPassword ? (
            <FieldError>{state.fieldErrors.confirmPassword}</FieldError>
          ) : null}
        </Field>
      )}

      {state.error ? <FieldError role="alert">{state.error}</FieldError> : null}
      {state.fieldErrors && !state.error ? (
        <Alert variant="danger">
          <AlertIcon />
          <AlertDescription className="min-w-0 flex-1">Check the highlighted fields.</AlertDescription>
        </Alert>
      ) : null}

      {!isSignUp && (
        <Link
          className="mosh-focus self-end text-sm font-bold underline underline-offset-2"
          href="/forgot-password"
        >
          Forgot password?
        </Link>
      )}
      {siteKey && <Turnstile key={attempt} siteKey={siteKey} onToken={setToken} />}
      <Button type="submit" disabled={Boolean(siteKey && !token)} block loading={pending} loadingText="Working…">
        {isSignUp ? 'Create account' : 'Sign in'}
      </Button>
    </form>
  );
}
