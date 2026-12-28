import { useState } from 'react';
import { LockKeyhole } from './icons';
import { Logo, Spinner } from './primitives';
import { ThemeSwitch } from './theme-switch';
import { message, unlock } from '@/lib/client';

export function Gate({ setup, error, onReload }: { setup: boolean; error?: string; onReload: () => void }) {
  const [problem, setProblem] = useState('');
  const [checking, setChecking] = useState(false);
  return (
    <main className="gate">
      <ThemeSwitch />
      <div className="gate-card">
        <Logo />
        {setup || error ? (
          <>
            <h1>{error ? 'Studio unavailable' : 'Finish setup'}</h1>
            <p>
              {error ||
                'Set PHOTTLY_ORIGIN and a strong PHOTTLY_PASSWORD in the server environment, then restart Phottly.'}
            </p>
            <button className="primary" onClick={onReload}>
              Check again
            </button>
          </>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const password = String(new FormData(e.currentTarget).get('password'));
              setChecking(true);
              try {
                await unlock(password);
                onReload();
              } catch (err) {
                setProblem(message(err));
              } finally {
                setChecking(false);
              }
            }}
          >
            <h1>Unlock your studio</h1>
            <label className="field">
              <span className="label">Studio password</span>
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className="input"
              />
            </label>
            {problem && (
              <p role="alert" className="error">
                {problem}
              </p>
            )}
            <button className="primary" disabled={checking}>
              {checking ? <Spinner /> : <LockKeyhole size={17} />} Unlock studio
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
