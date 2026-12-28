import { useCallback, useEffect, useState } from 'react';
import type { Member, Offer, Statement } from '@phottly/saas/shared';
import { api, ApiError, message } from '@/lib/client';
import { ArrowUpRight, Chart, Coins, CreditCard, LogOut, Refresh } from '../icons';
import { Modal, Spinner } from '../primitives';
import { credits, date, money, number } from './format';
import { CreditActivity } from './credit-activity';

export function Billing({
  member,
  onClose,
  signOut,
  refresh,
  admin,
  returning,
}: {
  member: Member;
  onClose: () => void;
  signOut: () => void;
  refresh: () => void;
  admin?: () => void;
  returning: string | null;
}) {
  const [data, setData] = useState<Statement>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [link, setLink] = useState('');
  const [tab, setTab] = useState<'plans' | 'history'>('plans');
  const load = useCallback(
    async (before?: number) => {
      try {
        const result = await api<Statement>(
          'saas/billing' + (before ? '?before=' + before : ''),
          'GET',
          undefined,
          undefined,
          member.id,
        );
        setData((prev) =>
          before && prev
            ? { ...prev, entries: [...prev.entries, ...result.entries], next: result.next }
            : result,
        );
        setError('');
      } catch (err) {
        setError(message(err));
        if (err instanceof ApiError && err.status === 401) refresh();
      }
    },
    [member.id, refresh],
  );

  useEffect(() => {
    void load();
    const update = () => {
      if (!document.hidden) {
        void load();
        refresh();
      }
    };
    window.addEventListener('focus', update);
    return () => window.removeEventListener('focus', update);
  }, [load, refresh, member.balance]);
  useEffect(() => {
    if (!data?.pending) return;
    let attempts = 0;
    const interval = setInterval(() => {
      if (++attempts > 12) clearInterval(interval);
      else if (!document.hidden) {
        void load();
        refresh();
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [data?.pending, load, refresh]);

  async function start(offer?: Offer) {
    if (busy) return;
    setBusy(offer?.id ?? 'portal');
    setError('');
    setLink('');
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    try {
      const result = await api<{ url: string }>(
        'saas/billing',
        'POST',
        offer ? { action: 'checkout', offer } : { action: 'portal' },
        undefined,
        member.id,
      );
      if (tab && !tab.closed) tab.location.replace(result.url);
      else setLink(result.url);
    } catch (err) {
      tab?.close();
      setError(message(err));
      if (err instanceof ApiError && err.status === 401) refresh();
    } finally {
      setBusy('');
    }
  }

  return (
    <Modal title="Credits and billing" className="billing" onClose={onClose}>
      <div className="balance-banner">
        <div>
          <span className="label">Available credits</span>
          <strong>
            <Coins size={27} />
            {number(data?.balance ?? member.balance)}
          </strong>
          <span>{member.email}</span>
        </div>
        {data?.portal && (
          <button className="secondary" disabled={!!busy} onClick={() => start()}>
            Manage billing <ArrowUpRight size={15} />
          </button>
        )}
      </div>
      {returning === 'success' && (
        <p className="message" role="status">
          {data?.pending
            ? 'Waiting for payment confirmation…'
            : 'Your balance updates after Stripe confirms your payment.'}
        </p>
      )}
      {returning === 'cancelled' && (
        <p className="message">Checkout closed. You can try again at any time.</p>
      )}
      {member.suspended && (
        <p className="message">Studio access is paused. You can still manage your subscription.</p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {link && (
        <a href={link} className="text-link stripe-link" target="_blank" rel="noreferrer">
          Continue to Stripe <ArrowUpRight size={15} />
        </a>
      )}
      <div className="saas-tabs">
        <button aria-pressed={tab === 'plans'} onClick={() => setTab('plans')}>
          Buy credits
        </button>
        <button aria-pressed={tab === 'history'} onClick={() => setTab('history')}>
          Activity
        </button>
        <button
          aria-label="Refresh balance"
          className="icon-btn"
          onClick={() => {
            void load();
            refresh();
          }}
        >
          <Refresh size={16} />
        </button>
      </div>
      {!data && !error && (
        <div role="status" aria-label="Loading billing" className="saas-empty">
          <Spinner />
        </div>
      )}
      {data && tab === 'plans' && (
        <>
          {data.subscription && (
            <div className="plan-status">
              <CreditCard size={19} />
              <div>
                <strong>{data.subscription.name}</strong> · {data.subscription.status.replace(/_/g, ' ')}
                {data.subscription.periodEnd && (
                  <small>
                    {data.subscription.ends ? 'Ends' : 'Current period ends'}{' '}
                    {date(data.subscription.periodEnd)}
                  </small>
                )}
              </div>
            </div>
          )}
          {data.unavailable && (
            <p className="error">Some prices could not be loaded. Try refreshing in a moment.</p>
          )}
          <div className="offers">
            {data.offers.map((offer) => {
              const recurring = offer.kind === 'monthly';
              const subscribed = !!data.subscription && recurring;
              return (
                <div key={offer.id} className="offer-row">
                  <div className="offer-name">
                    <strong>{offer.name}</strong>
                    <small>
                      {credits(offer.credits)} {recurring ? 'per month' : 'once'}
                    </small>
                  </div>
                  <strong className="offer-price">
                    {money(offer.amount, offer.currency)}
                    {recurring && <small> / mo</small>}
                  </strong>
                  <button
                    className={recurring ? 'primary' : 'secondary'}
                    aria-label={(subscribed ? 'Manage ' : recurring ? 'Subscribe to ' : 'Buy ') + offer.name}
                    disabled={!!busy || (subscribed && !data.portal)}
                    onClick={() => start(subscribed ? undefined : offer)}
                  >
                    {busy === offer.id ? (
                      <Spinner />
                    ) : subscribed ? (
                      'Manage'
                    ) : recurring ? (
                      'Subscribe'
                    ) : (
                      'Buy'
                    )}
                    <ArrowUpRight size={14} />
                  </button>
                </div>
              );
            })}
          </div>
          {!data.offers.length && !data.unavailable && !member.suspended && (
            <p className="saas-empty">No credit packages are currently on sale.</p>
          )}
          {data.offers.length > 0 && (
            <p className="fine">
              Stripe opens in a new tab. Monthly plans renew until you cancel. Unused credits carry over.
              Failed generations return their credits automatically.
            </p>
          )}
        </>
      )}
      {data && tab === 'history' && (
        <CreditActivity
          data={data}
          busy={!!busy}
          more={async (before) => {
            setBusy('more');
            await load(before);
            setBusy('');
          }}
        />
      )}
      <footer className="billing-footer">
        {admin && (
          <button className="text-link" onClick={admin}>
            <Chart size={16} />
            Admin dashboard
          </button>
        )}
        <button className="text-link" onClick={signOut}>
          <LogOut size={16} />
          Sign out
        </button>
      </footer>
    </Modal>
  );
}
