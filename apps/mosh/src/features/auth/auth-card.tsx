'use client';
import { useState } from 'react';
import { Alert, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { Button } from '@/components/mosh/button';
import { Card } from '@/components/mosh/card';
import { Sticker } from '@/components/mosh/sticker';
import { PasswordPanel } from './password-panel';
import { OAuthButton } from './oauth-button';
type Mode = 'sign-in' | 'sign-up';
const COPY: Record<
  Mode,
  {
    kicker: string;
    title: string;
    line: string;
    switchPrompt: string;
    switchLabel: string;
  }
> = {
  'sign-in': {
    kicker: 'Welcome back',
    title: 'Sign in',
    line: 'Your cast and every shot you made are waiting.',
    switchPrompt: 'New here?',
    switchLabel: 'Create an account',
  },
  'sign-up': {
    kicker: 'New here',
    title: 'Create your account',
    line: 'Save your references, photos and videos in one workspace.',
    switchPrompt: 'Already have an account?',
    switchLabel: 'Sign in',
  },
};
export function AuthCard({
  initialMode = 'sign-in',
  redirectTo,
  maintenance = false,
}: {
  initialMode?: Mode;
  redirectTo?: string | null;
  maintenance?: boolean;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const isSignUp = mode === 'sign-up';
  const next = redirectTo || '/app';
  const c = COPY[mode];
  return (
    <Card ground="paper" size="lg" className="relative shadow-mosh-sheet">
      <Sticker rotate={-3}>{c.kicker}</Sticker>
      <h1 className="mosh-display mt-5 text-[44px] leading-[0.88] text-mosh-fg @sm:text-[60px]">{c.title}</h1>
      <p className="mt-3 text-[15px] leading-snug text-mosh-muted">{c.line}</p>

      {maintenance ? (
        <Alert variant="warn" className="mt-5">
          <AlertIcon />
          <AlertDescription className="min-w-0 flex-1">
            Maintenance mode. Admin accounts only right now.
          </AlertDescription>
        </Alert>
      ) : null}

      <PasswordPanel key={mode} isSignUp={isSignUp} redirectTo={next} />
      {(process.env.NEXT_PUBLIC_GOOGLE_OAUTH === 'true' || process.env.NEXT_PUBLIC_APPLE_OAUTH === 'true') && (
        <div className="mt-4 flex flex-col gap-3">
          {process.env.NEXT_PUBLIC_GOOGLE_OAUTH === 'true' && <OAuthButton provider="google" next={next} />}
          {process.env.NEXT_PUBLIC_APPLE_OAUTH === 'true' && <OAuthButton provider="apple" next={next} />}
        </div>
      )}
      <p className="mt-7 border-t border-mosh-line pt-5 text-[14px] text-mosh-muted">
        {c.switchPrompt}{' '}
        <Button variant="link" onClick={() => setMode(isSignUp ? 'sign-in' : 'sign-up')}>
          {c.switchLabel}
        </Button>
      </p>
    </Card>
  );
}
