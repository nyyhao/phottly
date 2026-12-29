'use client';
import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
type Widget = {
  render: (
    target: HTMLElement,
    options: {
      sitekey: string;
      size: 'flexible';
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
    },
  ) => string;
  remove: (id: string) => void;
};
export function Turnstile({ siteKey, onToken }: { siteKey: string; onToken: (value: string | null) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const api = (window as Window & { turnstile?: Widget }).turnstile;
    if (!api || !ready || !root.current) return;
    const id = api.render(root.current, {
      sitekey: siteKey,
      size: 'flexible',
      callback: (value) => {
        setError(false);
        onToken(value);
      },
      'expired-callback': () => onToken(null),
      'error-callback': () => {
        setError(true);
        onToken(null);
      },
    });
    return () => api.remove(id);
  }, [ready, siteKey, onToken]);
  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setReady(true)}
        onError={() => setError(true)}
      />
      <div ref={root} />
      {error && (
        <p role="alert" className="text-sm text-mosh-danger-text">
          Verification unavailable. Reload the page to try again.
        </p>
      )}
    </>
  );
}
