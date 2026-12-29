import { describe, expect, it } from 'vitest';
import {
  removalReason,
  removalRelationship,
  reportReason,
  reportStatus,
  suspensionKind,
} from '@/contracts/moderation';
import {
  REMOVAL_REASONS,
  REMOVAL_RELATIONSHIPS,
  REPORT_REASONS,
  REPORT_STATUSES,
  SUSPENSION_KINDS,
} from '../../domain/vocabulary';
describe('moderation contract vocabularies match the domain', () => {
  it.each([
    ['report reason', reportReason.options, REPORT_REASONS],
    ['report status', reportStatus.options, REPORT_STATUSES],
    ['suspension kind', suspensionKind.options, SUSPENSION_KINDS],
    ['removal reason', removalReason.options, REMOVAL_REASONS],
    ['removal relationship', removalRelationship.options, REMOVAL_RELATIONSHIPS],
  ] as const)('%s', (_name, contractValues, domainValues) => {
    expect([...contractValues].sort()).toEqual([...domainValues].sort());
  });
});
