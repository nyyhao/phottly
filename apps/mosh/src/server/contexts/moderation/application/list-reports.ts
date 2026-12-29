import type { Page } from '@/server/kernel/application/cursor';
import type { Actor } from '@/server/kernel/application/ports';
import type { Report } from '../domain/report';
import type { ReportStatus } from '../domain/vocabulary';
import { moderationErrors } from './errors';
import type { ReportsRepository } from './ports';
export type ListReportsQuery = {
  readonly status?: ReportStatus;
  readonly cursor?: string;
  readonly limit: number;
};
export type ListReportsDeps = {
  readonly reports: ReportsRepository;
};
export const makeListReports =
  (deps: ListReportsDeps) =>
  async (actor: Actor, query: ListReportsQuery): Promise<Page<Report>> => {
    if (actor.kind !== 'user' || !actor.isAdmin) throw moderationErrors.adminOnly();
    return deps.reports.listByStatus(query);
  };
