import { useState } from 'react';
import { api, message } from '@/lib/client';
import type { Session } from '@/lib/studio';
import { Logo, Spinner } from '../primitives';
import { ThemeSwitch } from '../theme-switch';
import { Mail, ArrowLeft, ArrowUpRight } from '../icons';

export function Access({ session, reload }: { session: Session; reload: () => void }) {
  const [email, setEmail] = useState('');
  const [challenge, setChallenge] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  async function submit() {
    if (working) return;
    setError('');
    setWorking(true);
    try {
      if (!challenge) {
        const data = await api<{ challenge: string }>('saas/auth', 'POST', { action: 'request', email });
        setChallenge(data.challenge);
      } else {
        await api('saas/auth', 'POST', { action: 'verify', challenge, code });
        if (typeof BroadcastChannel !== 'undefined') {
          const channel = new BroadcastChannel('phottly-session');
          channel.postMessage('signed-in');
          channel.close();
        }
        reload();
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setWorking(false);
    }
  }
  return (
    <main className="gate">
      <ThemeSwitch />
      <div className="gate-card account-gate">
        <Logo />
        {session.access === 'setup' ? (
          <>
            <h1>Finish SaaS setup</h1>
            <p>Check the studio URL, account settings and email delivery configuration on the server.</p>
            <button className="primary" onClick={reload}>
              Check again
            </button>
            <a
              className="text-link"
              href="https://github.com/nyyhao/phottly/blob/main/docs/saas.md"
              rel="noreferrer"
              target="_blank"
            >
              Read the setup guide <ArrowUpRight size={14} />
            </a>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <h1>{challenge ? 'Check your email' : 'Sign in to Phottly'}</h1>
            {challenge ? (
              <p>
                Enter the eight-digit code sent to <strong>{email}</strong>. It expires in 10 minutes.
              </p>
            ) : (
              <p>
                {session.saas?.signup === 'closed'
                  ? 'Only existing members can sign in.'
                  : 'We’ll email you a code to sign in or create your account.'}
              </p>
            )}
            {challenge ? (
              <label className="field" key="code">
                <span className="label">Sign-in code</span>
                <input
                  className="input verification-code"
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{8}"
                  required
                  placeholder="00000000"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  autoFocus
                />
              </label>
            ) : (
              <label className="field" key="email">
                <span className="label">Email address</span>
                <input
                  className="input"
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  maxLength={254}
                  placeholder="you@example.com"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </label>
            )}
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button className="primary" disabled={working}>
              {working ? <Spinner /> : <Mail size={17} />}
              {challenge ? 'Sign in' : 'Email me a code'}
            </button>
            {challenge && (
              <button
                type="button"
                className="text-link"
                disabled={working}
                onClick={() => {
                  setChallenge('');
                  setError('');
                  setCode('');
                }}
              >
                <ArrowLeft size={15} /> Try again or change email
              </button>
            )}
          </form>
        )}
      </div>
    </main>
  );
}
