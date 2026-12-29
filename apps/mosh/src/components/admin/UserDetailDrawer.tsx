'use client';
import { formatDateTime } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Ban, Coins, Minus, Plus, Shield, ShieldCheck } from '@/components/mosh/icons';
import type { AdminJobView, AdminUserOverview, AdminUserView } from './types';
import { getAdminUserResponse, type GetAdminUserResponse } from '@/contracts/admin';
import type { AdminQueueEntryResponse } from '@/contracts/generation';
import { adjustCreditsResponse } from '@/contracts/credits';
import { suspensionResponse } from '@/contracts/moderation';
import { apiClient, newIdempotencyKey, paths } from '@/features/api';
import { accountTypeFor } from '@/features/session';
import { legacyGenerationModeForRunMode, runStatusToGenerationStatus } from '@/components/studio/studio.utils';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { Card } from '@/components/mosh/card';
import { Checkbox } from '@/components/mosh/checkbox';
import { Input } from '@/components/mosh/input';
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/mosh/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/mosh/table';
import { cn } from '@/lib/utils';
import { FeedbackBanner, JobStatusBadge, LoadingRow, type Feedback } from './panel-kit';
import { banBadge, planLabel } from './UsersPanel.utils';
type UserDetailDrawerProps = {
  userId: string;
  onClose: () => void;
  onUserChanged: () => void;
};
function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-mosh-sm border-2 border-dashed border-mosh-line-strong px-4 py-6 text-center text-[12.5px] font-semibold text-mosh-faint">
      {children}
    </p>
  );
}
function toUserView(payload: GetAdminUserResponse): AdminUserView {
  const sub = payload.subscription;
  const suspension = payload.suspension;
  return {
    id: payload.userId,
    email: payload.email ?? undefined,
    role: payload.role,
    accountType: accountTypeFor(payload),
    subscriptionPlan: sub.hasActiveSubscription
      ? (`${sub.planTier}-${sub.billingCycle}` as AdminUserView['subscriptionPlan'])
      : null,
    subscriptionTier: sub.hasActiveSubscription ? sub.planTier : null,
    hasActiveSubscription: sub.hasActiveSubscription,
    monthlyCredits: sub.hasActiveSubscription ? sub.monthlyCredits : 0,
    credits: payload.creditBalance,
    createdAt: payload.createdAt,
    bannedUntil: suspension?.endsAt ?? null,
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
function toJobView(entry: AdminQueueEntryResponse): AdminJobView {
  const mode = legacyGenerationModeForRunMode(entry.mode);
  return {
    id: entry.id,
    status: runStatusToGenerationStatus(entry.status) ?? 'failed',
    model: entry.model ?? mode,
    prompt: entry.prompt ?? '',
    creditsCost: entry.chargedCredits,
    numOutputs: entry.requestedOutputs,
    assetType: null,
    errorMessage: entry.failure?.message ?? null,
    generationMode: mode,
    createdAt: entry.createdAt,
    completedAt: entry.finishedAt,
    previewUrls: [],
  };
}
function toOverview(payload: GetAdminUserResponse): AdminUserOverview {
  return {
    user: toUserView(payload),
    counts: payload.counts,
    recentJobs: payload.recentJobs.map(toJobView),
    recentTransactions: payload.recentTransactions,
  };
}
export function UserDetailDrawer({ userId, onClose, onUserChanged }: UserDetailDrawerProps) {
  const [overview, setOverview] = useState<AdminUserOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [creditsDelta, setCreditsDelta] = useState('');
  const [creditsReason, setCreditsReason] = useState('');
  const [creditsBusy, setCreditsBusy] = useState(false);
  const [banReason, setBanReason] = useState('');
  const [banPermanent, setBanPermanent] = useState(false);
  const [banDays, setBanDays] = useState('30');
  const [banBusy, setBanBusy] = useState(false);
  const [showBanForm, setShowBanForm] = useState(false);
  const [roleBusy, setRoleBusy] = useState(false);
  const [confirmRole, setConfirmRole] = useState(false);
  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await apiClient.request({
        method: 'GET',
        path: paths.adminUser(userId),
        response: getAdminUserResponse,
      });
      setOverview(toOverview(payload));
    } catch (error) {
      setFeedback({
        type: 'error',
        message: errorMessage(error, 'Failed to load user.'),
      });
    } finally {
      setLoading(false);
    }
  }, [userId]);
  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);
  const refreshAfterAction = useCallback(async () => {
    await loadOverview();
    onUserChanged();
  }, [loadOverview, onUserChanged]);
  const handleAdjustCredits = async (sign: 1 | -1) => {
    const magnitude = Math.trunc(Number(creditsDelta));
    if (!Number.isFinite(magnitude) || magnitude <= 0) {
      setFeedback({ type: 'error', message: 'Enter a positive whole number of credits.' });
      return;
    }
    if (!creditsReason.trim()) {
      setFeedback({ type: 'error', message: 'A reason is required for credit changes.' });
      return;
    }
    setCreditsBusy(true);
    setFeedback(null);
    try {
      const payload = await apiClient.request({
        method: 'POST',
        path: paths.adminUserCreditAdjustments(userId),
        body: { delta: sign * magnitude, note: creditsReason.trim() },
        idempotencyKey: newIdempotencyKey(),
        response: adjustCreditsResponse,
      });
      setCreditsDelta('');
      setCreditsReason('');
      setFeedback({
        type: 'success',
        message: `Balance updated. New balance: ${payload.balance} credits.`,
      });
      await refreshAfterAction();
    } catch (error) {
      setFeedback({
        type: 'error',
        message: errorMessage(error, 'Failed to adjust credits.'),
      });
    } finally {
      setCreditsBusy(false);
    }
  };
  const handleBan = async () => {
    if (!banReason.trim()) {
      setFeedback({ type: 'error', message: 'A ban reason is required.' });
      return;
    }
    const days = Math.trunc(Number(banDays));
    if (!banPermanent && (!Number.isFinite(days) || days < 1)) {
      setFeedback({ type: 'error', message: 'Enter a valid number of days (or pick permanent).' });
      return;
    }
    setBanBusy(true);
    setFeedback(null);
    try {
      await apiClient.request({
        method: 'POST',
        path: paths.adminUserSuspensions(userId),
        body: {
          kind: banPermanent ? 'permanent' : 'temporary',
          reason: banReason.trim(),
          ...(banPermanent ? {} : { days }),
        },
        response: suspensionResponse,
      });
      setShowBanForm(false);
      setBanReason('');
      setFeedback({ type: 'success', message: 'User banned.' });
      await refreshAfterAction();
    } catch (error) {
      setFeedback({
        type: 'error',
        message: errorMessage(error, 'Failed to ban user.'),
      });
    } finally {
      setBanBusy(false);
    }
  };
  const handleUnban = async () => {
    setBanBusy(true);
    setFeedback(null);
    try {
      const suspensionId = user?.suspension?.id;
      if (!suspensionId) {
        throw new Error('No suspension record found for this user.');
      }
      await apiClient.request({
        method: 'POST',
        path: paths.adminUserSuspensionLift(userId, suspensionId),
        body: {},
      });
      setFeedback({ type: 'success', message: 'User unbanned.' });
      await refreshAfterAction();
    } catch (error) {
      setFeedback({
        type: 'error',
        message: errorMessage(error, 'Failed to unban user.'),
      });
    } finally {
      setBanBusy(false);
    }
  };
  const handleRoleToggle = async () => {
    if (!overview) return;
    const nextRole = overview.user.role === 'admin' ? 'member' : 'admin';
    setRoleBusy(true);
    setFeedback(null);
    try {
      await apiClient.request({
        method: 'POST',
        path: paths.adminUserRole(userId),
        body: { role: nextRole },
      });
      setConfirmRole(false);
      setFeedback({ type: 'success', message: `Role changed to ${nextRole}.` });
      await refreshAfterAction();
    } catch (error) {
      setFeedback({
        type: 'error',
        message: errorMessage(error, 'Failed to change role.'),
      });
    } finally {
      setRoleBusy(false);
    }
  };
  const user = overview?.user ?? null;
  const isBannedOrSuspended = Boolean(user?.isBanned || user?.suspension);
  return (
    <Sheet
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent side="auto" size="lg">
        <SheetHeader>
          <SheetTitle
            className={cn('truncate', user?.email && 'font-mosh-body text-[20px] normal-case tracking-normal')}
          >
            {user?.email ?? 'User detail'}
          </SheetTitle>
          <SheetDescription className="font-mono text-[12px] normal-case tracking-normal">
            {userId}
          </SheetDescription>
        </SheetHeader>

        <SheetBody className="flex flex-col gap-6 pb-8 pt-2">
          <FeedbackBanner feedback={feedback} />

          {loading || !user ? (
            <LoadingRow label="Loading user…" className="py-16" />
          ) : (
            <>
              <section aria-label="Overview" className="grid grid-cols-2 gap-3">
                <Card size="sm" className="gap-1.5">
                  <p className="mosh-kicker text-[10px] text-mosh-faint">Status</p>
                  <div className="flex flex-wrap items-center gap-1.5">{banBadge(user)}</div>
                  {user.bannedUntil && user.isBanned ? (
                    <p className="text-[11px] text-mosh-faint">Until {formatDateTime(user.bannedUntil)}</p>
                  ) : null}
                  {user.suspension ? (
                    <p className="break-words text-[11px] text-mosh-faint">
                      {user.suspension.severity}: {user.suspension.reason}
                    </p>
                  ) : null}
                </Card>
                <Card size="sm" className="gap-1.5">
                  <p className="mosh-kicker text-[10px] text-mosh-faint">Credits</p>
                  <p className="mosh-display text-[26px] tabular-nums text-mosh-fg">{user.credits}</p>
                </Card>
                <Card size="sm" className="gap-1.5">
                  <p className="mosh-kicker text-[10px] text-mosh-faint">Plan</p>
                  <p className="text-[14px] font-bold text-mosh-fg">{planLabel(user)}</p>
                  {user.subscriptionStatus ? (
                    <p className="text-[11px] text-mosh-faint">
                      {user.subscriptionStatus}
                      {user.monthlyCredits ? ` · ${user.monthlyCredits} cr/mo` : ''}
                    </p>
                  ) : null}
                </Card>
                <Card size="sm" className="gap-1.5">
                  <p className="mosh-kicker text-[10px] text-mosh-faint">Role</p>
                  <p className="text-[14px] font-bold capitalize text-mosh-fg">{user.role}</p>
                  <p className="text-[11px] text-mosh-faint">Joined {formatDateTime(user.createdAt)}</p>
                </Card>
              </section>

              <section aria-label="Counts" className="flex flex-wrap gap-2">
                <Badge variant="outline" size="md">
                  {overview?.counts.jobs ?? 0} jobs
                </Badge>
                <Badge variant="outline" size="md">
                  {overview?.counts.assets ?? 0} assets
                </Badge>
                <Badge variant="outline" size="md">
                  {overview?.counts.uploads ?? 0} uploads
                </Badge>
                <Badge variant="outline" size="md">
                  {overview?.counts.references ?? 0} references
                </Badge>
              </section>

              <section className="flex flex-col gap-3 rounded-mosh-md bg-mosh-raised p-4 ring-1 ring-inset ring-mosh-raised-line">
                <div className="flex items-center gap-2 text-mosh-fg">
                  <Coins className="size-4" />
                  <h3 className="text-[13.5px] font-extrabold">Adjust credits</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    value={creditsDelta}
                    onChange={(event) => setCreditsDelta(event.target.value)}
                    placeholder="Amount"
                    aria-label="Credit amount"
                    className="w-28"
                  />
                  <Input
                    type="text"
                    value={creditsReason}
                    onChange={(event) => setCreditsReason(event.target.value)}
                    placeholder="Reason (required, goes to ledger)"
                    aria-label="Reason for credit change"
                    className="min-w-0 flex-1"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="soft"
                    size="sm"
                    loading={creditsBusy}
                    onClick={() => void handleAdjustCredits(1)}
                  >
                    <Plus />
                    Grant
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    loading={creditsBusy}
                    onClick={() => void handleAdjustCredits(-1)}
                  >
                    <Minus />
                    Deduct
                  </Button>
                </div>
              </section>

              <section className="flex flex-col gap-3 rounded-mosh-md bg-mosh-raised p-4 ring-1 ring-inset ring-mosh-raised-line">
                <div className="flex items-center gap-2 text-mosh-fg">
                  <Ban className="size-4" />
                  <h3 className="text-[13.5px] font-extrabold">Ban / unban</h3>
                </div>
                {isBannedOrSuspended ? (
                  <Button
                    variant="soft"
                    size="sm"
                    className="self-start"
                    loading={banBusy}
                    onClick={() => void handleUnban()}
                  >
                    <ShieldCheck />
                    Lift ban / suspension
                  </Button>
                ) : showBanForm ? (
                  <div className="flex flex-col gap-3">
                    <Input
                      type="text"
                      value={banReason}
                      onChange={(event) => setBanReason(event.target.value)}
                      placeholder="Ban reason (required)"
                      aria-label="Ban reason"
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-mosh-fg">
                        <Checkbox
                          size="sm"
                          checked={banPermanent}
                          onCheckedChange={(checked) => setBanPermanent(checked === true)}
                        />
                        Permanent
                      </label>
                      {!banPermanent ? (
                        <Input
                          type="number"
                          min={1}
                          step={1}
                          value={banDays}
                          onChange={(event) => setBanDays(event.target.value)}
                          trailing="days"
                          aria-label="Ban duration in days"
                          className="w-28"
                        />
                      ) : null}
                    </div>
                    <div className="flex gap-2">
                      <Button variant="danger" size="sm" loading={banBusy} onClick={() => void handleBan()}>
                        <Ban />
                        Confirm ban
                      </Button>
                      <Button variant="soft" size="sm" disabled={banBusy} onClick={() => setShowBanForm(false)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button variant="danger" size="sm" className="self-start" onClick={() => setShowBanForm(true)}>
                    <Ban />
                    Ban user
                  </Button>
                )}
              </section>

              <section className="flex flex-col gap-3 rounded-mosh-md bg-mosh-raised p-4 ring-1 ring-inset ring-mosh-raised-line">
                <div className="flex items-center gap-2 text-mosh-fg">
                  <Shield className="size-4" />
                  <h3 className="text-[13.5px] font-extrabold">Role</h3>
                </div>
                {confirmRole ? (
                  <div className="flex flex-col gap-2">
                    <p className="text-[12.5px] text-mosh-muted">
                      Change role to{' '}
                      <strong className="text-mosh-fg">{user.role === 'admin' ? 'member' : 'admin'}</strong>?
                    </p>
                    <div className="flex gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        loading={roleBusy}
                        onClick={() => void handleRoleToggle()}
                      >
                        Confirm
                      </Button>
                      <Button variant="soft" size="sm" disabled={roleBusy} onClick={() => setConfirmRole(false)}>
                        Back
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button variant="soft" size="sm" className="self-start" onClick={() => setConfirmRole(true)}>
                    {user.role === 'admin' ? 'Demote to member' : 'Promote to admin'}
                  </Button>
                )}
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="text-[13.5px] font-extrabold text-mosh-fg">Recent credit transactions</h3>
                {overview?.recentTransactions?.length ? (
                  <Table density="compact" minWidth={420}>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Type</TableHead>
                        <TableHead align="end">Amount</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {overview.recentTransactions.map((tx) => (
                        <TableRow key={tx.id}>
                          <TableCell className="align-top text-[12.5px]">{tx.transactionType}</TableCell>
                          <TableCell
                            align="end"
                            className={cn(
                              'align-top font-bold tabular-nums',
                              tx.amount >= 0 ? 'text-mosh-fg' : 'text-mosh-danger-text',
                            )}
                          >
                            {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                          </TableCell>
                          <TableCell className="max-w-[200px] break-words align-top text-[12.5px] text-mosh-muted">
                            {tx.description ?? '—'}
                          </TableCell>
                          <TableCell className="whitespace-nowrap align-top text-[12.5px] text-mosh-muted">
                            {formatDateTime(tx.createdAt)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <EmptyNote>No credit transactions yet.</EmptyNote>
                )}
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="text-[13.5px] font-extrabold text-mosh-fg">Recent jobs</h3>
                {overview?.recentJobs.length ? (
                  <div className="flex flex-col gap-2">
                    {overview.recentJobs.map((job) => (
                      <div
                        key={job.id}
                        className="rounded-mosh-sm p-3 text-[12.5px] ring-1 ring-inset ring-mosh-line"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <JobStatusBadge status={job.status} />
                          <span className="font-semibold text-mosh-fg">{job.model}</span>
                          <span className="text-mosh-muted">{job.creditsCost} cr</span>
                          <span className="ml-auto text-mosh-muted">{formatDateTime(job.createdAt)}</span>
                        </div>
                        <p className="mt-2 break-words text-mosh-muted">
                          {job.prompt.length > 140 ? `${job.prompt.slice(0, 139)}…` : job.prompt}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyNote>No generation jobs yet.</EmptyNote>
                )}
              </section>
            </>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
