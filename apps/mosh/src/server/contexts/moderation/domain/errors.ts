import { AppError } from '@/server/kernel/domain/errors';
export const moderationDomainErrors = {
  invalidSuspensionWindow: (reason: string, details: Record<string, unknown> = {}) =>
    new AppError('invalid', 'moderation.invalid_suspension_window', reason, { details }),
  invalidReportTarget: () =>
    new AppError(
      'invalid',
      'moderation.invalid_report_target',
      'A report needs the asset or the run it is about.',
    ),
  invalidIdentityBlockWindow: (reason: string) =>
    new AppError('invalid', 'moderation.invalid_identity_block_window', reason),
  invalidEvidenceWindow: (reason: string, details: Record<string, unknown> = {}) =>
    new AppError('invalid', 'moderation.invalid_evidence_window', reason, { details }),
};
