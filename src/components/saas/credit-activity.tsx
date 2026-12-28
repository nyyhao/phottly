import { useCallback, useEffect, useState } from 'react';
import type { Statement } from '@phottly/saas/shared';
import { api, message } from '@/lib/client';
import { Spinner } from '../primitives';
import { number, signed, timestamp } from './format';

type Page = Pick<Statement, 'entries' | 'next'>;

export function CreditActivity({
  data,
  busy,
  more,
}: {
  data: Page;
  busy: boolean;
  more: (cursor: number) => void;
}) {
  return (
    <div className="statement" role="region" aria-label="Credit activity" tabIndex={0}>
      {!data.entries.length && <p className="saas-empty">No credit activity yet.</p>}
      {data.entries.map((entry) => (
        <div key={entry.id} className="entry-row">
          <div>
            <strong>{entry.label}</strong>
            <small>{timestamp(entry.time)}</small>
          </div>
          <div>
            <strong className={entry.delta > 0 ? 'positive' : ''}>{signed(entry.delta)}</strong>
            <small>{number(entry.balance)} left</small>
          </div>
        </div>
      ))}
      {data.next && (
        <button className="text-link" disabled={busy} onClick={() => more(data.next!)}>
          Older activity
        </button>
      )}
    </div>
  );
}

export function AccountActivity({ actor, user }: { actor: string; user: string }) {
  const [data, setData] = useState<Page>();
  const [error, setError] = useState('');
  const [busy, working] = useState(false);
  const load = useCallback(
    async (cursor?: number) => {
      working(true);
      setError('');
      try {
        const query = new URLSearchParams({ user });
        if (cursor) query.set('before', String(cursor));
        const result = await api<Page>('saas/admin?' + query, 'GET', undefined, undefined, actor);
        setData((prev) =>
          cursor && prev ? { ...result, entries: [...prev.entries, ...result.entries] } : result,
        );
      } catch (e) {
        setError(message(e));
      } finally {
        working(false);
      }
    },
    [actor, user],
  );
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {data ? (
        <CreditActivity data={data} busy={busy} more={load} />
      ) : (
        !error && (
          <div role="status" aria-label="Loading activity" className="saas-empty">
            <Spinner />
          </div>
        )
      )}
    </>
  );
}
