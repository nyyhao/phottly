import type { Actor, Clock, UnitOfWork } from '@/server/kernel/application/ports';
import type { Report } from '../domain/report';
import { moderationErrors } from './errors';
import type { CreditsRefunds, ReportsRepository } from './ports';
export type ResolveReportCommand = {
  readonly actor: Actor;
  readonly reportId: string;
  readonly outcome: 'upheld' | 'rejected';
  readonly refundCredits?: number;
  readonly resolutionNote?: string | null;
};
export type ResolveReportDeps = {
  readonly uow: UnitOfWork;
  readonly reports: ReportsRepository;
  readonly credits: CreditsRefunds;
  readonly clock: Clock;
};
export const makeResolveReport =
  (deps: ResolveReportDeps) =>
  async (command: ResolveReportCommand): Promise<Report> => {
    if (command.actor.kind !== 'user' || !command.actor.isAdmin) throw moderationErrors.adminOnly();
    const existing = await deps.reports.findById(command.reportId);
    if (!existing) throw moderationErrors.reportNotFound();
    if (existing.status !== 'pending') throw moderationErrors.reportAlreadyResolved(existing.status);
    const refundCredits = command.outcome === 'upheld' ? (command.refundCredits ?? null) : null;
    if (command.outcome === 'upheld' && (!refundCredits || refundCredits <= 0))
      throw moderationErrors.invalidRefundAmount();
    const now = deps.clock.now();
    const claimed = await deps.uow.run((tx) =>
      deps.reports.claim(tx, command.reportId, {
        status: command.outcome,
        refundCredits,
        resolutionNote: command.resolutionNote ?? null,
        resolvedBy: command.actor.kind === 'user' ? command.actor.userId : existing.reporterUserId,
        resolvedAt: now,
      }),
    );
    if (!claimed) throw moderationErrors.reportRefundClaimedConcurrently();
    if (command.outcome === 'rejected') return claimed;
    try {
      const refundEntryId = await deps.credits.refundReport({
        userId: claimed.reporterUserId,
        reportId: claimed.id,
        credits: refundCredits!,
        idempotencyKey: `report:${claimed.id}:refund`,
      });
      await deps.uow.run((tx) => deps.reports.setRefundEntry(tx, claimed.id, refundEntryId));
      return { ...claimed, refundEntryId };
    } catch (error) {
      await deps.uow.run((tx) => deps.reports.revertClaim(tx, claimed.id));
      throw error;
    }
  };
