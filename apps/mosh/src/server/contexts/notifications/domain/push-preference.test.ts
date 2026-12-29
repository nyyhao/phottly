import { describe, expect, it } from 'vitest';
import type { RunId } from '@/server/kernel/domain/brand';
import { allowsPush } from './push-preference';
import type { PushEvent } from './push-event';
const runFinished: PushEvent = {
  type: 'run_finished',
  runId: 'run-1' as RunId,
  outcome: 'completed',
  firstAssetId: null,
};
describe('allowsPush', () => {
  it('defaults to allowed when the account has no preference row', () => {
    expect(allowsPush(null, runFinished)).toBe(true);
  });
  it('respects an explicit opt-out', () => {
    expect(allowsPush({ runFinished: false }, runFinished)).toBe(false);
  });
  it('respects an explicit opt-in', () => {
    expect(allowsPush({ runFinished: true }, runFinished)).toBe(true);
  });
});
