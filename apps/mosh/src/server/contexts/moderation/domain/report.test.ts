import { describe, expect, it } from 'vitest';
import type { AssetId, RunId } from '@/server/kernel/domain/brand';
import { createReportTarget, sameReportTarget } from './report';
const runId = 'run-1' as RunId;
const assetId = 'asset-1' as AssetId;
describe('createReportTarget', () => {
  it('accepts a run and slot', () => {
    expect(createReportTarget({ runId, slotIndex: 0, assetId: null })).toEqual({
      runId,
      slotIndex: 0,
      assetId: null,
    });
  });
  it('accepts an asset alone', () => {
    expect(createReportTarget({ runId: null, slotIndex: null, assetId })).toEqual({
      runId: null,
      slotIndex: null,
      assetId,
    });
  });
  it('refuses a target with neither a run nor an asset', () => {
    expect(() => createReportTarget({ runId: null, slotIndex: null, assetId: null })).toThrow(/asset or the run/);
  });
  it('refuses a slot index without a run', () => {
    expect(() => createReportTarget({ runId: null, slotIndex: 0, assetId })).toThrow(/asset or the run/);
  });
});
describe('sameReportTarget', () => {
  it('is true for identical targets', () => {
    const target = createReportTarget({ runId, slotIndex: 2, assetId: null });
    expect(sameReportTarget(target, { ...target })).toBe(true);
  });
  it('is false when the slot differs', () => {
    const a = createReportTarget({ runId, slotIndex: 0, assetId: null });
    const b = createReportTarget({ runId, slotIndex: 1, assetId: null });
    expect(sameReportTarget(a, b)).toBe(false);
  });
});
