'use client';
import { formatDateTime } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { RefreshCw, Shield } from '@/components/mosh/icons';
import { listAdminUsersResponse, type AdminUserListItemResponse } from '@/contracts/admin';
import { apiClient, paths } from '@/features/api';
import { accountTypeFor } from '@/features/session';
import type { AdminUserView } from './types';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { EmptyState } from '@/components/mosh/empty-state';
import { Pagination } from '@/components/mosh/pagination';
import { SearchField } from '@/components/mosh/search-field';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/mosh/table';
import { cn } from '@/lib/utils';
import { FeedbackBanner, LoadingRow, type Feedback } from './panel-kit';
import { banBadge, planLabel } from './UsersPanel.utils';
import { UserDetailDrawer } from './UserDetailDrawer';
const PAGE_SIZE = 20;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function toUserView(item: AdminUserListItemResponse): AdminUserView {
  const sub = item.subscription;
  const suspension = item.suspension;
  return {
    id: item.userId,
    email: item.email ?? undefined,
    role: item.role,
    accountType: accountTypeFor(item),
    subscriptionPlan: sub.hasActiveSubscription
      ? (`${sub.planTier}-${sub.billingCycle}` as AdminUserView['subscriptionPlan'])
      : null,
    subscriptionTier: sub.hasActiveSubscription ? sub.planTier : null,
    hasActiveSubscription: sub.hasActiveSubscription,
    monthlyCredits: sub.hasActiveSubscription ? sub.monthlyCredits : 0,
    credits: item.creditBalance,
    createdAt: item.createdAt,
    bannedUntil: null,
    isBanned: suspension?.kind === 'permanent',
    suspension: suspension
      ? {
          id: suspension.id,
          severity: suspension.kind,
          reason: suspension.reason,
          createdAt: suspension.createdAt,
        }
      : null,
    subscriptionStatus: sub.hasActiveSubscription ? sub.status : null,
  };
}
export function UsersPanel() {
  const [users, setUsers] = useState<AdminUserView[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const cursors = useRef<(string | null | undefined)[]>([null]);
  const loadUsers = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      if (activeSearch) {
        const payload = await apiClient.request({
          method: 'GET',
          path: paths.adminUsers(),
          query: {
            ...(UUID_RE.test(activeSearch) ? { userId: activeSearch } : { email: activeSearch }),
            limit: PAGE_SIZE,
          },
          response: listAdminUsersResponse,
        });
        setUsers(payload.items.map(toUserView));
        setTotal(payload.total);
        return;
      }
      let p = page;
      while (p > 1 && cursors.current[p - 1] === undefined) p -= 1;
      let items: AdminUserListItemResponse[] = [];
      let count = 0;
      for (;;) {
        const payload = await apiClient.request({
          method: 'GET',
          path: paths.adminUsers(),
          query: {
            ...(cursors.current[p - 1] ? { cursor: cursors.current[p - 1] as string } : {}),
            limit: PAGE_SIZE,
          },
          response: listAdminUsersResponse,
        });
        items = payload.items;
        count = payload.total;
        cursors.current[p] = payload.nextCursor;
        if (p === page || payload.nextCursor === null) break;
        p += 1;
      }
      setUsers(items.map(toUserView));
      setTotal(count);
    } catch (error) {
      setFeedback({
        type: 'error',
        message: errorMessage(error, 'Failed to load users.'),
      });
    } finally {
      setLoading(false);
    }
  }, [page, activeSearch]);
  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);
  const runSearch = (query: string) => {
    setPage(1);
    cursors.current = [null];
    setActiveSearch(query.trim());
  };
  const clearSearch = () => {
    setSearchInput('');
    setActiveSearch('');
    setPage(1);
    cursors.current = [null];
  };
  const onRowKeyDown = (userId: string) => (event: KeyboardEvent<HTMLTableRowElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setSelectedUserId(userId);
    }
  };
  const totalPages = activeSearch ? 1 : Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-mosh-muted">
            <Shield className="size-5" />
            <h1 className="mosh-display text-[28px] text-mosh-fg">Users</h1>
          </div>
          <p className="max-w-2xl text-[13.5px] leading-relaxed text-mosh-muted">
            Browse accounts, adjust credit balances, ban or unban users, and manage roles. All changes are written
            to the credit ledger and moderation audit log.
          </p>
        </div>
        <Button variant="soft" size="sm" onClick={() => void loadUsers()} loading={loading}>
          <RefreshCw />
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchField
          aria-label="Search by email or user ID"
          placeholder="Search by email or paste a user ID…"
          className="min-w-0 flex-1"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          onSearch={runSearch}
          onClear={clearSearch}
        />
        <Badge variant="soft" size="lg">
          {total} user{total === 1 ? '' : 's'}
        </Badge>
      </div>

      <FeedbackBanner feedback={feedback} />

      {loading ? (
        <LoadingRow label="Loading users…" className="py-20" />
      ) : users.length === 0 ? (
        <EmptyState
          variant="dashed"
          size="sm"
          doodle="circle"
          title="No users found"
          description={activeSearch ? 'No users match this search.' : 'No users yet.'}
        />
      ) : (
        <Table variant="boxed">
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead align="end">Credits</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow
                key={user.id}
                tabIndex={0}
                role="button"
                aria-label={`View ${user.email ?? user.id}`}
                onClick={() => setSelectedUserId(user.id)}
                onKeyDown={onRowKeyDown(user.id)}
                className="mosh-focus-inset cursor-pointer"
              >
                <TableCell>
                  <p className="max-w-[260px] truncate font-semibold text-mosh-fg">{user.email ?? 'no email'}</p>
                  <p className="mt-1 font-mono text-[10.5px] text-mosh-faint">{user.id}</p>
                </TableCell>
                <TableCell>
                  {user.role === 'admin' ? (
                    <Badge variant="solid">Admin</Badge>
                  ) : (
                    <span className="text-mosh-muted">Member</span>
                  )}
                </TableCell>
                <TableCell>
                  <p className="text-mosh-fg">{planLabel(user)}</p>
                  {user.subscriptionStatus ? (
                    <p className="mt-1 text-[11px] text-mosh-faint">{user.subscriptionStatus}</p>
                  ) : null}
                </TableCell>
                <TableCell align="end" className="font-semibold tabular-nums text-mosh-fg">
                  {user.credits}
                </TableCell>
                <TableCell>{banBadge(user)}</TableCell>
                <TableCell className="whitespace-nowrap text-[12.5px] text-mosh-muted">
                  {formatDateTime(user.createdAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {!activeSearch && totalPages > 1 ? (
        <div className={cn('flex justify-end', loading && 'pointer-events-none opacity-60')}>
          <Pagination page={page} pageCount={totalPages} onPageChange={setPage} />
        </div>
      ) : null}

      {selectedUserId ? (
        <UserDetailDrawer
          userId={selectedUserId}
          onClose={() => setSelectedUserId(null)}
          onUserChanged={() => void loadUsers()}
        />
      ) : null}
    </div>
  );
}
