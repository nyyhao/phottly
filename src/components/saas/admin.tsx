import { useCallback, useEffect, useRef, useState } from 'react';
import type { AdminAction, AdminReport, Member, UserRow } from '@phottly/saas/shared';
import { api, ApiError, message } from '@/lib/client';
import { Activity, Chart, Coins, CreditCard, Users, Clock, Refresh, Search, ChevronRight } from '../icons';
import { Modal, Spinner } from '../primitives';
import { AccountActivity } from './credit-activity';
import { date, number, money, signed, timestamp } from './format';

type Section = 'Accounts' | 'Payments' | 'Admin log';

function Overview({ data }: { data: AdminReport }) {
  const max = Math.max(1, ...data.week.map((item) => item.credits));
  const stats = [
    { label: 'Accounts', amount: data.totals.accounts, Icon: Users },
    { label: 'Active plans', amount: data.totals.active, Icon: CreditCard },
    { label: 'Credits available', amount: data.totals.outstanding, Icon: Coins },
  ];
  return (
    <section className="overview" aria-label="Overview">
      <div className="usage-card">
        <div className="stat-label">
          <Activity size={17} /> Credits used · 7 days
        </div>
        <strong>{number(data.totals.spent)}</strong>
        <div className="usage-chart" role="list" aria-label="Daily credits charged in UTC">
          {data.week.map((day) => {
            const name = new Date(day.date + 'T00:00:00Z').toLocaleDateString(undefined, {
              weekday: 'short',
              timeZone: 'UTC',
            });
            const label =
              day.date + ' · ' + number(day.credits) + ' credits · ' + number(day.outputs) + ' outputs';
            return (
              <div key={day.date} role="listitem" aria-label={label} title={label}>
                <span className="bar-track">
                  <span style={{ height: Math.max(3, (day.credits / max) * 100) + '%' }} />
                </span>
                <small>{name}</small>
              </div>
            );
          })}
        </div>
      </div>
      {stats.map(({ label, amount, Icon }) => (
        <div key={label} className="stat-card">
          <div className="stat-label">
            <Icon size={17} />
            {label}
          </div>
          <strong>{number(amount)}</strong>
          <small>
            {label === 'Accounts'
              ? number(data.totals.suspended) + ' suspended'
              : label === 'Active plans'
                ? 'Monthly subscriptions'
                : 'Across all accounts'}
          </small>
        </div>
      ))}
    </section>
  );
}

function Manage({
  user,
  member,
  close,
  onSuccess,
  refresh,
}: {
  user: UserRow;
  member: Member;
  close: () => void;
  onSuccess: () => void;
  refresh: () => void;
}) {
  const [action, choose] = useState<'add' | 'remove' | 'access' | 'activity'>('add');
  const [amount, change] = useState('');
  const [reason, explain] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const operation = useRef<{ input: string; id: string } | null>(null);
  const adjustment = action !== 'access';
  const delta = Number(amount) * (action === 'remove' ? -1 : 1);
  const next = user.balance + delta;
  const label = adjustment
    ? action === 'remove'
      ? 'Remove credits'
      : 'Add credits'
    : user.suspended
      ? 'Restore access'
      : 'Suspend access';
  async function submit() {
    if (working) return;
    const input = JSON.stringify([action, amount, reason]);
    if (operation.current?.input !== input) operation.current = { id: crypto.randomUUID(), input };
    const target = { id: operation.current.id, user: user.id, reason };
    const body: AdminAction = adjustment
      ? { ...target, action: 'adjust', delta }
      : { ...target, action: user.suspended ? 'restore' : 'suspend' };
    setWorking(true);
    setError('');
    try {
      await api('saas/admin', 'POST', body, undefined, member.id);
      onSuccess();
    } catch (e) {
      setError(message(e));
      if (e instanceof ApiError && e.status === 401) refresh();
    } finally {
      setWorking(false);
    }
  }
  return (
    <Modal
      title="Manage account"
      onClose={() => {
        if (!working) close();
      }}
      className="manage-user"
    >
      <div className="user-overview">
        <strong>{user.email}</strong>
        <small>
          Joined {date(user.joined)} · {user.plan ?? 'No plan'}
        </small>
        <div>
          <Coins size={18} />
          {number(user.balance)} credits
        </div>
      </div>
      <div className="saas-tabs">
        <button disabled={working} aria-pressed={action === 'add'} onClick={() => choose('add')}>
          Add
        </button>
        <button disabled={working} aria-pressed={action === 'remove'} onClick={() => choose('remove')}>
          Deduct
        </button>
        {(!user.admin || user.suspended) && (
          <button disabled={working} aria-pressed={action === 'access'} onClick={() => choose('access')}>
            Access
          </button>
        )}
        <button disabled={working} aria-pressed={action === 'activity'} onClick={() => choose('activity')}>
          Activity
        </button>
      </div>
      {action === 'activity' ? (
        <AccountActivity actor={member.id} user={user.id} />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {adjustment ? (
            <label className="field">
              <span className="label">Credits</span>
              <input
                className="input"
                type="number"
                inputMode="numeric"
                min={1}
                max={action === 'remove' ? Math.max(0, user.balance) : 1_000_000}
                required
                disabled={working}
                step={1}
                value={amount}
                onChange={(e) => change(e.target.value)}
              />
              {amount && <small>New balance · {number(next)}</small>}
            </label>
          ) : (
            <p className="body-copy">
              {user.suspended
                ? 'This user can sign in to the studio again.'
                : 'This ends all sessions and blocks generation. Existing subscriptions keep renewing. The customer retains access to billing.'}
            </p>
          )}
          <label className="field">
            <span className="label">Reason for the admin log</span>
            <input
              className="input"
              type="text"
              disabled={working}
              value={reason}
              onChange={(e) => explain(e.target.value)}
              minLength={3}
              maxLength={240}
              required
            />
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="confirm-row">
            <button type="button" className="secondary" disabled={working} onClick={close}>
              Cancel
            </button>
            <button
              className={
                'primary' + (action === 'remove' || (!adjustment && !user.suspended) ? ' danger' : '')
              }
              disabled={working || reason.trim().length < 3 || (adjustment && !amount)}
            >
              {working ? <Spinner /> : label}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function Accounts({
  data,
  page,
  turn,
  choose,
}: {
  data: AdminReport;
  page: number;
  turn: (page: number) => void;
  choose: (user: UserRow) => void;
}) {
  return (
    <>
      <div className="account-list">
        <div className="account-head" aria-hidden="true">
          <span>Account</span>
          <span>Plan</span>
          <span>Balance</span>
          <span>Outputs</span>
          <span>Access</span>
          <span />
        </div>
        {data.users.map((user) => (
          <button key={user.id} className="account-row" onClick={() => choose(user)}>
            <span className="identity">
              <span className="avatar" aria-hidden="true">
                {user.email.substring(0, 1).toUpperCase()}
              </span>
              <span>
                <strong>
                  <span className="visually-hidden">Manage </span>
                  {user.email}
                </strong>
                <small>{(user.admin ? 'Admin · ' : '') + date(user.joined)}</small>
              </span>
            </span>
            <span className="account-plan">
              {user.plan ?? 'No plan'}
              {user.status && user.status !== 'active' && <small>{user.status.replace(/_/g, ' ')}</small>}
            </span>
            <span className="account-balance">
              {number(user.balance)} <small>credits</small>
            </span>
            <span className="account-outputs">{number(user.outputs)}</span>
            <span className={'access-state' + (user.suspended ? ' paused' : '')}>
              {user.suspended ? 'Suspended' : 'Active'}
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
        {!data.users.length && <p className="saas-empty">No matching accounts.</p>}
      </div>
      <footer className="account-paging">
        <span>
          {data.matches ? number(page * 15 + 1) + '–' + number(page * 15 + data.users.length) + ' of ' : ''}
          {number(data.matches)} accounts
        </span>
        <button className="text-link" disabled={!page} onClick={() => turn(page - 1)}>
          Previous
        </button>
        <button
          className="text-link"
          disabled={(page + 1) * 15 >= data.matches}
          onClick={() => turn(page + 1)}
        >
          Next
        </button>
      </footer>
    </>
  );
}

function Records({ data, section }: { data: AdminReport; section: Section }) {
  if (section === 'Payments')
    return (
      <div className="record-list">
        <div className="gross">
          Gross payments{' '}
          <strong>
            {data.gross
              .map((x) => money(x.amount, x.currency) + ' ' + x.currency.toUpperCase())
              .join(' · ') || '—'}
          </strong>
          <small>Before refunds and fees · Latest 50 payments</small>
        </div>
        {!data.payments.length && <p className="saas-empty">Confirmed Stripe payments will appear here.</p>}
        {data.payments.map((item) => (
          <div key={item.id} className="record">
            <div>
              <strong>{item.email}</strong>
              <small>
                {item.offer} · {timestamp(item.time)}
              </small>
            </div>
            <div>
              <strong>
                {money(item.amount, item.currency)} {item.currency.toUpperCase()}
              </strong>
              <small>
                {signed(item.credits)} credits
                {item.reversed ? ' · ' + number(item.reversed) + ' reversed' : ''}
              </small>
            </div>
          </div>
        ))}
      </div>
    );
  return (
    <div className="record-list">
      {!data.audit.length && (
        <p className="saas-empty">Credit adjustments and access changes will appear here.</p>
      )}
      {data.audit.map((item) => (
        <div key={item.id} className="record">
          <div>
            <strong>{item.target}</strong>
            <p>{item.reason}</p>
            <small>
              {item.actor} · {timestamp(item.time)}
            </small>
          </div>
          <strong>
            {item.delta
              ? signed(item.delta) + ' credits'
              : item.action === 'suspend'
                ? 'Suspended'
                : 'Restored'}
          </strong>
        </div>
      ))}
    </div>
  );
}

export function Admin({
  member,
  refresh,
  notice,
}: {
  member: Member;
  refresh: () => void;
  notice: (msg: string) => void;
}) {
  const [section, view] = useState<Section>('Accounts');
  const [page, turn] = useState(0);
  const [search, query] = useState('');
  const [selected, choose] = useState<UserRow>();
  const [data, setData] = useState<AdminReport>();
  const [error, setError] = useState('');
  const [busy, working] = useState(false);
  const requestId = useRef(0);
  const load = useCallback(async () => {
    const id = ++requestId.current;
    working(true);
    setError('');
    try {
      const data = await api<AdminReport>(
        'saas/admin',
        'POST',
        { action: 'search', query: search, page },
        undefined,
        member.id,
      );
      if (id === requestId.current) setData(data);
    } catch (err) {
      if (id === requestId.current) setError(message(err));
      if (err instanceof ApiError && [401, 403].includes(err.status)) refresh();
    } finally {
      if (id === requestId.current) working(false);
    }
  }, [page, search, member.id, refresh]);
  useEffect(() => {
    requestId.current++;
    const timer = setTimeout(() => void load(), search ? 220 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);
  return (
    <main className="admin-page">
      <div className="admin-frame">
        <div className="admin-heading">
          <div>
            <h1>Admin dashboard</h1>
            {data && (
              <p>
                Registration {data.signup} <span>·</span>{' '}
                {data.billing === 'off'
                  ? 'Payments off'
                  : data.billing === 'test'
                    ? 'Stripe test mode'
                    : 'Stripe live'}
              </p>
            )}
          </div>
          <button
            className="secondary"
            onClick={() => void load()}
            disabled={busy}
            aria-label="Refresh dashboard"
          >
            <Refresh size={16} />
            <span>Refresh</span>
          </button>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {data ? (
          <>
            <Overview data={data} />
            <section className="admin-panel" aria-label={section}>
              <div className="admin-tools">
                <div className="saas-tabs">
                  {(
                    [
                      ['Accounts', Users],
                      ['Payments', Chart],
                      ['Admin log', Clock],
                    ] as const
                  ).map(([name, Icon]) => (
                    <button key={name} onClick={() => view(name)} aria-pressed={section === name}>
                      <Icon size={16} />
                      {name}
                    </button>
                  ))}
                </div>
                {section === 'Accounts' && (
                  <label className="search">
                    <Search size={16} />
                    <input
                      type="search"
                      aria-label="Search accounts"
                      placeholder="Search by email"
                      value={search}
                      maxLength={254}
                      onChange={(e) => {
                        query(e.target.value);
                        turn(0);
                      }}
                    />
                  </label>
                )}
              </div>
              {section === 'Accounts' ? (
                <Accounts data={data} page={page} turn={turn} choose={choose} />
              ) : (
                <Records data={data} section={section} />
              )}
            </section>
            {selected && (
              <Manage
                member={member}
                user={selected}
                close={() => choose(undefined)}
                refresh={refresh}
                onSuccess={() => {
                  choose(undefined);
                  refresh();
                  void load();
                  notice('Account updated.');
                }}
              />
            )}
          </>
        ) : (
          !error && (
            <div role="status" aria-label="Loading dashboard" className="saas-empty">
              <Spinner />
            </div>
          )
        )}
      </div>
    </main>
  );
}
